#!/usr/bin/env python3
"""Authoritative OSM PBF canonical extraction for JakSim.

Coordinates are metric JakSim world coordinates before quantization:
+X east, +Z south, origin and scale locked to public/data/jakpus.json.gz.
Canonical geometry is stored as flat integer millimetres (unit=0.001 m), so
compilation-time clipping/deduplication never starts from pre-rounded 0.5 m data.
"""
import gzip
import json
import os
from collections import defaultdict

import osmium as o
from shapely.geometry import Polygon
from shapely.validation import explain_validity

LON0, LAT0, KX, KZ = 106.82752125, -6.1836195, 110672.31793973382, 110574.0
PBF = os.environ.get('OSM_PBF', '.cache/osm/jaksim-20261208.osm.pbf')
OUT = os.environ.get('WORLD_OUT', 'public/data/osm-fusion.json.gz')
AUDIT = os.environ.get('COVERAGE_OUT', '.dev/fusion-coverage.geojson')
CORE = [-4450.0, -1985.0, 1185.0, 7150.0]
PILOT = [840.0, 1260.0, 2520.0, 5040.0]
EXPANSION = [1185.0, 1260.0, 2520.0, 5040.0]

ROAD_DEFAULTS = {
    'motorway': (11.0, 3, 1), 'motorway_link': (7.0, 2, 1),
    'trunk': (10.5, 3, 0), 'trunk_link': (6.5, 2, 1),
    'primary': (9.5, 3, 0), 'primary_link': (6.0, 2, 1),
    'secondary': (7.5, 2, 0), 'secondary_link': (5.5, 1, 1),
    'tertiary': (6.0, 2, 0), 'tertiary_link': (5.0, 1, 0),
    'residential': (4.5, 2, 0), 'unclassified': (4.5, 2, 0),
    'living_street': (3.2, 1, 0), 'service': (3.5, 1, 0),
    'busway': (7.0, 2, 1), 'pedestrian': (4.0, 0, 0),
    'cycleway': (2.2, 0, 0), 'steps': (2.2, 0, 0),
    'footway': (2.0, 0, 0), 'path': (1.6, 0, 0),
}
LANDUSE_MAP = {
    'residential': 1, 'commercial': 2, 'retail': 3,
    'recreation_ground': 4, 'cemetery': 4, 'park': 4,
    'institutional': 5, 'education': 5, 'civic': 5,
    'industrial': 6, 'forest': 7, 'grass': 7, 'meadow': 7,
    'railway': 8, 'construction': 8,
}
SURFACE_TAGS = ('natural', 'leisure', 'landuse', 'amenity', 'public_transport', 'water', 'area', 'highway')
POI_KEYS = ('amenity', 'shop', 'office', 'tourism', 'craft', 'healthcare', 'brand', 'operator', 'public_transport', 'railway')


def xz(lon, lat):
    return ((lon - LON0) * KX, (lat - LAT0) * -KZ)


def lonlat(x, z):
    return [x / KX + LON0, LAT0 + z / KZ]


def mm(v):
    return int(round(v * 1000.0))


def flat_mm(points):
    out = []
    for x, z in points:
        out.extend((mm(x), mm(z)))
    return out


def ring_points(ring):
    pts = []
    for p in ring:
        try:
            if not p.location.valid():
                continue
        except Exception:
            pass
        pts.append(xz(p.lon, p.lat))
    if len(pts) > 2 and pts[0] == pts[-1]:
        pts.pop()
    return pts


def way_points(way):
    pts = []
    for p in way.nodes:
        try:
            if not p.location.valid():
                continue
        except Exception:
            pass
        pts.append(xz(p.lon, p.lat))
    return pts


def ring_area(ring):
    return sum(x * z2 - x2 * z for (x, z), (x2, z2) in zip(ring, ring[1:] + ring[:1])) / 2.0


def ring_centroid(ring):
    return [sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)]


def bbox_parts(parts):
    xs = [p[0] for outer, holes in parts for ring in [outer] + holes for p in ring]
    zs = [p[1] for outer, holes in parts for ring in [outer] + holes for p in ring]
    return [min(xs), min(zs), max(xs), max(zs)]


def bbox_line(points):
    return [min(p[0] for p in points), min(p[1] for p in points), max(p[0] for p in points), max(p[1] for p in points)]


def intersects(bb, r):
    return bb[0] <= r[2] and bb[2] >= r[0] and bb[1] <= r[3] and bb[3] >= r[1]


def zone(bb):
    in_core = intersects(bb, CORE)
    in_pilot = intersects(bb, PILOT)
    in_expansion = intersects(bb, EXPANSION)
    if in_expansion:
        z = 'pilot'
    elif in_pilot:
        z = 'overlap'
    elif in_core:
        z = 'core'
    else:
        z = 'outside'
    return z, {'core': in_core, 'pilotCandidate': in_pilot, 'expansion': in_expansion}


def parse_float(val):
    if val is None:
        return None
    s = str(val).strip().lower().replace(',', '.')
    for suffix in ('meters', 'meter', 'metres', 'metre', 'm'):
        if s.endswith(suffix):
            s = s[:-len(suffix)].strip()
    try:
        v = float(s)
        return v if v == v else None
    except ValueError:
        return None


def parse_int(val):
    v = parse_float(val)
    return int(round(v)) if v is not None else None


def prov(obj, ident):
    return {
        'osmId': ident,
        'version': obj.version,
        'timestamp': str(obj.timestamp),
        'changeset': obj.changeset,
        'uid': obj.uid,
        'source': 'osm-pbf',
    }


def attr_confidence(tags):
    return {
        'height': 'verified' if tags.get('height') else 'inferred' if tags.get('building:levels') else 'missing',
        'identity': 'verified' if tags.get('name') or tags.get('brand') or tags.get('operator') else 'missing',
        'geometry': 'verified',
    }


def base_record(obj, kind, ident, bb, tags, extra_attrs=None):
    zn, flags = zone(bb)
    return {
        'id': ident,
        'kind': kind,
        'zone': zn,
        'zoneFlags': flags,
        'version': obj.version,
        'deleted': bool(obj.deleted),
        'bbox': bb,
        'tags': dict(tags),
        'prov': prov(obj, ident),
        'confidence': attr_confidence(tags),
        'attrs': extra_attrs or {},
    }


def polygon_validity(parts):
    errors = []
    for idx, (outer, holes) in enumerate(parts):
        if len(outer) < 3:
            errors.append(f'outer[{idx}] degenerate')
            continue
        try:
            poly = Polygon(outer, holes)
            if poly.is_empty or poly.area <= 0:
                errors.append(f'outer[{idx}] empty')
            elif not poly.is_valid:
                errors.append(f'outer[{idx}] {explain_validity(poly)}')
        except Exception as exc:
            errors.append(f'outer[{idx}] {type(exc).__name__}: {exc}')
    return errors


def surface_type(tags):
    nat, lei, lu, am = tags.get('natural'), tags.get('leisure'), tags.get('landuse'), tags.get('amenity')
    pt = tags.get('public_transport')
    if nat == 'water' or tags.get('water'):
        return 'wa'
    if lei == 'park':
        return 'pk'
    if lei == 'garden':
        return 'gd'
    if lei in ('pitch', 'track'):
        return 'pi'
    if lei == 'playground':
        return 'pl'
    if lei in ('recreation_ground', 'sports_centre', 'stadium'):
        return 'rg'
    if nat in ('wood', 'scrub') or lu == 'forest':
        return 'fo'
    if lu in ('grass', 'meadow') or nat == 'grassland':
        return 'gr'
    if am == 'parking':
        return 'pa'
    if am in ('school', 'university', 'college'):
        return 'sc'
    if pt == 'platform':
        return 'pf'
    if tags.get('area') == 'yes' and tags.get('highway') == 'pedestrian':
        return 'pv'
    return None


def area_kind(tags):
    if tags.get('building:part') and tags.get('building:part') != 'no':
        return 'part'
    if tags.get('building') and tags.get('building') != 'no':
        return 'building'
    st = surface_type(tags)
    lu = LANDUSE_MAP.get(tags.get('landuse'))
    if st or lu:
        return 'area'
    if tags.get('amenity') == 'fountain':
        return 'fountainArea'
    return None


def area_attrs(tags, parts):
    outer_area = sum(abs(ring_area(o)) for o, h in parts)
    hole_area = sum(abs(ring_area(x)) for o, h in parts for x in h)
    min_height_exact = parse_float(tags.get('min_height'))
    min_level = parse_int(tags.get('building:min_level'))
    attrs = {
        'area': max(0.0, outer_area - hole_area),
        'outerArea': outer_area,
        'holeArea': hole_area,
        'height': parse_float(tags.get('height')),
        'levels': parse_int(tags.get('building:levels')),
        'minHeight': min_height_exact if min_height_exact is not None else (min_level or 0) * 3.5,
        'minHeightExact': min_height_exact is not None,
        'minLevel': min_level,
        'outers': len(parts),
        'holes': sum(len(h) for o, h in parts),
    }
    st = surface_type(tags)
    if st:
        attrs['surface'] = st
    lu = LANDUSE_MAP.get(tags.get('landuse'))
    if lu:
        attrs['landuse'] = lu
    return attrs


def road_attrs(tags):
    hw = tags.get('highway')
    cls = hw
    if hw in ('bus_guideway', 'busway') or (tags.get('busway') in ('lane', 'track') and tags.get('access') == 'no'):
        cls = 'busway'
    elif cls not in ROAD_DEFAULTS:
        if cls in ('track', 'bridleway', 'corridor'):
            cls = 'path'
        elif cls in ('construction', 'proposed', 'raceway', 'elevator', 'platform', 'bus_stop'):
            return None
        else:
            cls = 'service'
    dw, dln, do = ROAD_DEFAULTS[cls]
    lanes = max(0, min(8, parse_int(tags.get('lanes')) or dln))
    width = parse_float(tags.get('width'))
    if not width:
        if cls in ('motorway', 'trunk', 'primary', 'secondary'):
            width = max(dw * 0.72, min(20.0, lanes * 3.35)) if lanes > 0 else dw
        elif cls == 'busway':
            width = 7.4 if lanes >= 2 else 4.2
        else:
            width = dw
    layer = parse_int(tags.get('layer')) or 0
    bridge = tags.get('bridge') not in (None, 'no', 'false')
    return {
        'class': cls,
        'width': round(width, 2),
        'lanes': lanes,
        'oneway': 0 if tags.get('oneway') == 'no' else 1 if tags.get('oneway') in ('yes', '1', 'true', '-1') or do else 0,
        'reverse': tags.get('oneway') == '-1',
        'bridge': bool(bridge),
        'tunnel': tags.get('tunnel') in ('yes', 'culvert', 'true'),
        'passage': tags.get('tunnel') == 'building_passage',
        'layer': layer,
        'ramp': '_link' in cls or tags.get('junction') == 'roundabout',
        'turnLanes': tags.get('turn:lanes'),
        'turnLanesForward': tags.get('turn:lanes:forward'),
        'turnLanesBackward': tags.get('turn:lanes:backward'),
        'elevated': bool(bridge or layer >= 1),
    }


def railway_attrs(tags, points):
    rw = tags.get('railway')
    layer = parse_int(tags.get('layer')) or 0
    bridge = tags.get('bridge') not in (None, 'no', 'false')
    tunnel = tags.get('tunnel') in ('yes', 'true') or layer < 0
    avg_z = sum(p[1] for p in points) / len(points)
    y = 0.0
    if tunnel:
        y = -6.0
    elif bridge or layer >= 1:
        if rw == 'subway':
            y = 11.5
        elif rw in ('light_rail', 'monorail'):
            y = 10.5
        else:
            y = 9.0 if layer >= 1 else 8.0
    return {'railway': rw, 'bridge': bool(bridge), 'tunnel': bool(tunnel), 'layer': layer, 'y': y, 'avgZ': avg_z}


def node_kind(tags):
    if tags.get('natural') == 'tree':
        return 'tree'
    if tags.get('highway') == 'traffic_signals':
        return 'signal'
    if tags.get('highway') == 'stop':
        return 'stopSign'
    if tags.get('highway') == 'give_way':
        return 'giveWay'
    if tags.get('highway') == 'crossing':
        return 'crossingNode'
    if tags.get('highway') == 'bus_stop' or tags.get('public_transport') in ('stop_position', 'platform'):
        return 'transitStop'
    if tags.get('amenity') == 'fountain':
        return 'fountain'
    if tags.get('historic') in ('monument', 'memorial') or tags.get('tourism') == 'artwork':
        return 'artwork'
    if tags.get('man_made') == 'flagpole':
        return 'flagpole'
    if any(tags.get(k) for k in POI_KEYS):
        return 'poi'
    return None


def add_record(rows, rec):
    if rec['zone'] != 'outside':
        rows.append(rec)


def main():
    member_way_roles = defaultdict(list)
    building_groups = []
    restrictions = []
    rel_scan = o.FileProcessor(PBF).with_filter(o.filter.EntityFilter(o.osm.RELATION))
    for rel in rel_scan:
        tags = rel.tags
        members = list(rel.members)
        if tags.get('type') in ('multipolygon', 'building'):
            rid = 'r' + str(rel.id)
            group = {'id': rid, 'type': tags.get('type'), 'tags': dict(tags), 'prov': prov(rel, rid), 'outline': [], 'parts': [], 'members': []}
            for m in members:
                if m.type == 'w':
                    member_way_roles[m.ref].append({'relation': rid, 'role': m.role, 'relationType': tags.get('type')})
                    group['members'].append({'way': 'w' + str(m.ref), 'role': m.role})
                    if m.role == 'outline':
                        group['outline'].append('w' + str(m.ref))
                    elif m.role == 'part':
                        group['parts'].append('w' + str(m.ref))
            if tags.get('type') == 'building':
                building_groups.append(group)
        if tags.get('type') == 'restriction':
            kind = tags.get('restriction') or tags.get('restriction:motor_vehicle')
            frm = to = via = None
            for m in members:
                if m.role == 'from' and m.type == 'w':
                    frm = 'w' + str(m.ref)
                elif m.role == 'to' and m.type == 'w':
                    to = 'w' + str(m.ref)
                elif m.role == 'via':
                    via = ('n' if m.type == 'n' else 'w') + str(m.ref)
            if frm:
                restrictions.append({'id': 'r' + str(rel.id), 'from': frm, 'via': via, 'to': to, 'kind': kind, 'prov': prov(rel, 'r' + str(rel.id))})

    rows = []
    rejections = []
    max_ts = ''

    def remember_ts(obj):
        nonlocal max_ts
        ts = str(obj.timestamp)
        if ts > max_ts:
            max_ts = ts

    for node in o.FileProcessor(PBF).with_filter(o.filter.EntityFilter(o.osm.NODE)):
        kind = node_kind(node.tags)
        if not kind:
            continue
        remember_ts(node)
        x, z = xz(node.lon, node.lat)
        bb = [x, z, x, z]
        ident = 'n' + str(node.id)
        rec = base_record(node, kind, ident, bb, node.tags, {
            'leafType': node.tags.get('leaf_type'),
            'genus': node.tags.get('genus') or node.tags.get('species'),
            'direction': node.tags.get('direction') or node.tags.get('traffic_signals:direction'),
            'crossing': node.tags.get('crossing'),
        })
        rec['centroid'] = [x, z]
        rec['geom'] = {'type': 'point', 'point': [mm(x), mm(z)]}
        add_record(rows, rec)

    shadowed_ways = 0
    for way in o.FileProcessor(PBF).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)):
        tags = way.tags
        if not tags:
            continue
        remember_ts(way)
        pts = way_points(way)
        if len(pts) < 2:
            continue
        ident = 'w' + str(way.id)
        closed = len(way.nodes) >= 4 and way.nodes[0].ref == way.nodes[-1].ref
        bb = bbox_line(pts)
        zn, _ = zone(bb)
        if zn == 'outside':
            continue

        if tags.get('building') or tags.get('building:part'):
            if closed:
                if way.id in member_way_roles:
                    shadowed_ways += 1
            else:
                rejections.append({'id': ident, 'kind': 'building', 'reason': 'unclosed_building_way', 'evidence': {'nodes': len(pts), 'building': tags.get('building'), 'buildingPart': tags.get('building:part')}})
            continue

        geom = {'type': 'line', 'points': flat_mm(pts)}
        common = lambda kind, attrs: base_record(way, kind, ident, bb, tags, attrs)
        pt_platform = tags.get('public_transport') == 'platform' or tags.get('railway') == 'platform' or tags.get('highway') == 'platform'
        if pt_platform:
            if closed:
                # Closed platforms are authoritative polygons in the area scan (`surface=pf`).
                continue
            layer = parse_int(tags.get('layer')) or 0
            rec = common('platformLine', {
                'width': parse_float(tags.get('width')) or 4.0,
                'railway': tags.get('railway'),
                'highway': tags.get('highway'),
                'ref': tags.get('ref'),
                'covered': tags.get('covered') == 'yes',
                'shelter': tags.get('shelter') == 'yes',
                'bridge': tags.get('bridge') not in (None, 'no', 'false'),
                'tunnel': tags.get('tunnel') in ('yes', 'true'),
                'layer': layer,
            })
            rec['centroid'] = ring_centroid(pts)
            rec['geom'] = geom
            add_record(rows, rec)
            continue
        hw = tags.get('highway')
        if hw:
            if hw == 'footway' and tags.get('footway') == 'crossing':
                rec = common('crosswalk', {'highway': hw})
            else:
                attrs = road_attrs(tags)
                if attrs is None:
                    rejections.append({'id': ident, 'kind': 'road', 'reason': 'unsupported_highway_class', 'evidence': {'highway': hw, 'name': tags.get('name')}})
                    continue
                rec = common('road', attrs)
            rec['centroid'] = ring_centroid(pts)
            rec['geom'] = geom
            add_record(rows, rec)
            continue

        rw = tags.get('railway')
        if rw and rw not in ('rail', 'subway', 'light_rail', 'monorail', 'platform'):
            rejections.append({'id': ident, 'kind': 'rail', 'reason': 'unsupported_railway_class', 'evidence': {'railway': rw, 'name': tags.get('name')}})
        if rw in ('rail', 'subway', 'light_rail', 'monorail'):
            rec = common('rail', railway_attrs(tags, pts))
            rec['centroid'] = ring_centroid(pts)
            rec['geom'] = geom
            add_record(rows, rec)
            continue

        ww = tags.get('waterway')
        if ww and ww not in ('river', 'canal', 'stream', 'drain'):
            rejections.append({'id': ident, 'kind': 'waterway', 'reason': 'unsupported_waterway_class', 'evidence': {'waterway': ww, 'name': tags.get('name')}})
        if ww in ('river', 'canal', 'stream', 'drain'):
            width = parse_float(tags.get('width')) or (14.0 if ww == 'river' else 9.0 if ww == 'canal' else 4.5 if ww == 'stream' else 3.0)
            rec = common('waterway', {
                'waterway': ww,
                'width': round(width, 2),
                'tunnel': tags.get('tunnel') in ('yes', 'culvert', 'true'),
                'layer': parse_int(tags.get('layer')) or 0,
            })
            rec['centroid'] = ring_centroid(pts)
            rec['geom'] = geom
            add_record(rows, rec)
            continue

        if tags.get('natural') == 'tree_row':
            rec = common('treeRow', {})
            rec['centroid'] = ring_centroid(pts)
            rec['geom'] = geom
            add_record(rows, rec)
            continue

        bar = tags.get('barrier')
        if bar in ('fence', 'wall', 'hedge', 'retaining_wall'):
            rec = common('barrier', {'barrier': bar, 'height': parse_float(tags.get('height'))})
            rec['centroid'] = ring_centroid(pts)
            rec['geom'] = geom
            add_record(rows, rec)
            continue

    area_scan = o.FileProcessor(PBF).with_locations().with_areas().with_filter(o.filter.EntityFilter(o.osm.AREA))
    for area in area_scan:
        tags = area.tags
        kind = area_kind(tags)
        if not kind:
            continue
        remember_ts(area)
        parts = []
        ring_errors = []
        for outer in area.outer_rings():
            outer_pts = ring_points(outer)
            holes = []
            for inner in area.inner_rings(outer):
                inner_pts = ring_points(inner)
                if len(inner_pts) >= 3:
                    holes.append(inner_pts)
                else:
                    ring_errors.append('inner degenerate')
            if len(outer_pts) >= 3:
                parts.append((outer_pts, holes))
            else:
                ring_errors.append('outer degenerate')
        ident = ('w' if area.from_way() else 'r') + str(area.orig_id())
        if not parts:
            rejections.append({'id': ident, 'kind': kind, 'reason': 'bad_geometry', 'evidence': ring_errors})
            continue
        validity = polygon_validity(parts)
        if validity:
            rejections.append({'id': ident, 'kind': kind, 'reason': 'invalid_polygon', 'evidence': validity})
        bb = bbox_parts(parts)
        rec = base_record(area, kind, ident, bb, tags, area_attrs(tags, parts))
        rec['centroid'] = ring_centroid(parts[0][0])
        rec['geom'] = {'type': 'multi_polygon', 'rings': [[flat_mm(ring) for ring in [outer] + holes] for outer, holes in parts]}
        rec['invalid'] = validity
        if area.from_way() and area.orig_id() in member_way_roles:
            rec['attrs']['relationMemberships'] = member_way_roles[area.orig_id()]
        add_record(rows, rec)

    if restrictions:
        rows.append({
            'id': 'osm-turn-restrictions', 'kind': 'turnRestrictions', 'zone': 'core',
            'zoneFlags': {'core': True, 'pilotCandidate': True, 'expansion': True},
            'version': 0, 'deleted': False, 'bbox': CORE, 'centroid': [0, 0], 'tags': {},
            'prov': {'osmId': 'relations', 'source': 'osm-pbf'}, 'confidence': {'geometry': 'verified'},
            'attrs': {'count': len(restrictions)}, 'items': restrictions,
            'geom': {'type': 'relation_index'},
        })

    counts = defaultdict(int)
    for r in rows:
        counts[r['kind']] += 1
    out = {
        'source': 'OpenStreetMap contributors ODbL; canonical extraction from local Geofabrik/osmium PBF',
        'origin': [LON0, LAT0, KX, KZ],
        'unit': 0.001,
        'core': CORE,
        'pilotCandidate': PILOT,
        'expansion': EXPANSION,
        'sourceTimestampMax': max_ts,
        'counts': dict(counts),
        'shadowedRelationMemberWays': shadowed_ways,
        'buildingGroups': building_groups,
        'records': rows,
        'rejections': rejections,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    tmp = OUT + '.tmp'
    with gzip.open(tmp, 'wt', compresslevel=6) as f:
        json.dump(out, f, separators=(',', ':'))
    os.replace(tmp, OUT)

    if os.environ.get('FUSE_AUDIT'):
        os.makedirs(os.path.dirname(AUDIT), exist_ok=True)
        feats = []
        for r in rows:
            if r['zone'] not in ('pilot', 'overlap') and not r['tags'].get('name'):
                continue
            g = r['geom']
            if g['type'] == 'multi_polygon':
                coords = []
                for part in g['rings']:
                    rings = []
                    for ring in part:
                        pts = [lonlat(ring[i] / 1000.0, ring[i + 1] / 1000.0) for i in range(0, len(ring), 2)]
                        pts.append(pts[0])
                        rings.append(pts)
                    coords.append(rings)
                geom = {'type': 'MultiPolygon', 'coordinates': coords}
            elif g['type'] == 'line':
                geom = {'type': 'LineString', 'coordinates': [lonlat(g['points'][i] / 1000.0, g['points'][i + 1] / 1000.0) for i in range(0, len(g['points']), 2)]}
            else:
                geom = {'type': 'Point', 'coordinates': lonlat(g['point'][0] / 1000.0, g['point'][1] / 1000.0)}
            feats.append({'type': 'Feature', 'properties': {'id': r['id'], 'kind': r['kind'], 'zone': r['zone'], 'name': r['tags'].get('name', '')}, 'geometry': geom})
        with open(AUDIT, 'w') as f:
            json.dump({'type': 'FeatureCollection', 'features': feats}, f)

    print(json.dumps({
        'records': len(rows), 'counts': dict(counts), 'rejections': len(rejections),
        'pilot': sum(r['zone'] == 'pilot' for r in rows),
        'overlap': sum(r['zone'] == 'overlap' for r in rows),
        'core': sum(r['zone'] == 'core' for r in rows),
        'buildingParts': counts.get('part', 0), 'multiOuterBuildings': sum(r['kind'] == 'building' and r['attrs'].get('outers', 0) > 1 for r in rows),
        'holes': sum(r['attrs'].get('holes', 0) for r in rows), 'shadowedWays': shadowed_ways, 'buildingGroups': len(building_groups),
        'bytes': os.path.getsize(OUT), 'maxTs': max_ts,
    }))


if __name__ == '__main__':
    main()
