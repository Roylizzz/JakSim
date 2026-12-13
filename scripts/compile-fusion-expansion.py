#!/usr/bin/env python3
"""Compile the canonical OSM-PBF pilot expansion into JakSim's runtime extract schema.

Ownership rule: existing curated data owns the old core; canonical PBF owns geometry in
the pilot expansion. For OSM IDs crossing x=1185, canonical full ways/polygons are clipped
to the exact core∪pilot union and replace the clipped legacy geometry, so the seam is stitched
rather than duplicated.
"""
import copy
import gzip
import json
import math
import os
from collections import defaultdict

from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient as orient_polygon
from shapely.ops import unary_union
from shapely.validation import make_valid

LON0, LAT0, KX, KZ, QD = 106.82752125, -6.1836195, 110672.31793973382, 110574.0, 0.5
SOURCE = 'public/data/jakpus.json.gz'
CANON = 'public/data/osm-fusion.json.gz'
OUT = 'public/data/jakpus-expanded.json.gz'
COVERAGE = '.dev/expansion-coverage.json'

CORE = [-4450.0, -1985.0, 1185.0, 7150.0]
PILOT = [840.0, 1260.0, 2520.0, 5040.0]
EXPANSION = [1185.0, 1260.0, 2520.0, 5040.0]
RECT_SLAB = [-4450, -1985, 2520, 7150]
CORE_BOX = box(CORE[0], CORE[1], CORE[2], CORE[3])
EXP_BOX = box(EXPANSION[0], EXPANSION[1], EXPANSION[2], EXPANSION[3])
UNION = unary_union([CORE_BOX, EXP_BOX])


def load_gz(path):
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        return json.load(f)


def write_gz(path, data):
    tmp = path + '.tmp'
    with gzip.open(tmp, 'wt', encoding='utf-8', compresslevel=6) as f:
        json.dump(data, f, separators=(',', ':'))
    os.replace(tmp, path)


def mm_line(flat):
    return [(flat[i] / 1000.0, flat[i + 1] / 1000.0) for i in range(0, len(flat), 2)]


def q_val(v):
    return int(round(v / QD))


def ring_area(ring):
    return sum(x * z2 - x2 * z for (x, z), (x2, z2) in zip(ring, ring[1:] + ring[:1])) / 2.0


def clean_quant_ring(ring, min_area=3.5):
    if len(ring) < 3:
        return None
    q = []
    for x, z in ring:
        qx, qz = q_val(x), q_val(z)
        if not q or q[-1][0] != qx or q[-1][1] != qz:
            q.append((qx, qz))
    if len(q) >= 2 and q[0] == q[-1]:
        q.pop()
    if len(q) < 3:
        return None
    pts = [(x * QD, z * QD) for x, z in q]
    if abs(ring_area(pts)) < min_area:
        return None
    flat = []
    for x, z in q:
        flat.extend((x, z))
    return flat


def clean_quant_line(points):
    q = []
    for x, z in points:
        qx, qz = q_val(x), q_val(z)
        if not q or q[-1][0] != qx or q[-1][1] != qz:
            q.append((qx, qz))
    if len(q) < 2:
        return None
    flat = []
    for x, z in q:
        flat.extend((x, z))
    return flat


def extract_polygons(geom, out=None):
    out = out if out is not None else []
    if geom.is_empty:
        return out
    gt = geom.geom_type
    if gt == 'Polygon':
        if geom.area > 0:
            out.append(geom)
    elif gt == 'MultiPolygon':
        out.extend(list(geom.geoms))
    elif gt == 'GeometryCollection':
        for g in geom.geoms:
            extract_polygons(g, out)
    return out


def extract_lines(geom, out=None):
    out = out if out is not None else []
    if geom.is_empty:
        return out
    gt = geom.geom_type
    if gt == 'LineString':
        if geom.length > 0.2:
            out.append(geom)
    elif gt == 'MultiLineString':
        out.extend([g for g in geom.geoms if g.length > 0.2])
    elif gt == 'GeometryCollection':
        for g in geom.geoms:
            extract_lines(g, out)
    return out


def polygon_rings(poly, stats):
    poly = orient_polygon(poly, sign=1.0)
    outer = clean_quant_ring(list(poly.exterior.coords)[:-1])
    if outer is None:
        stats['clippedDegenerate'] += 1
        return None
    rings = [outer]
    for interior in poly.interiors:
        hole = clean_quant_ring(list(interior.coords)[:-1], min_area=2.0)
        if hole is None:
            stats['holesLostQuantization'] += 1
        else:
            rings.append(hole)
    return rings


def canonical_part_geometries(rec, stats):
    parts = []
    for outer_index, part in enumerate(rec['geom'].get('rings') or []):
        if not part:
            continue
        outer = mm_line(part[0])
        holes = [mm_line(x) for x in part[1:]]
        try:
            geom = Polygon(outer, holes)
            if not geom.is_valid:
                stats['invalidRepaired'] += 1
                geom = make_valid(geom)
        except Exception as exc:
            stats['invalidRejected'] += 1
            stats['rejections'].append({'id': rec['id'], 'kind': rec['kind'], 'reason': 'invalid_polygon', 'evidence': str(exc)})
            continue
        for piece in extract_polygons(geom):
            parts.append((outer_index, piece))
    return parts


def clip_canonical_polygon(rec, stats):
    pieces = []
    for outer_index, geom in canonical_part_geometries(rec, stats):
        clipped = geom.intersection(UNION)
        for piece in extract_polygons(clipped):
            if piece.area >= 3.5:
                pieces.append((outer_index, piece))
    pieces.sort(key=lambda x: x[1].area, reverse=True)
    return pieces


def clip_canonical_line(rec, shape=UNION):
    pts = mm_line(rec['geom'].get('points') or [])
    if len(pts) < 2:
        return []
    line = LineString(pts)
    inter = line.intersection(shape)
    parts = extract_lines(inter)
    parts.sort(key=lambda g: line.project(Point(g.coords[0])))
    return parts


def centroid_ring_flat(flat):
    pts = [(flat[i] * QD, flat[i + 1] * QD) for i in range(0, len(flat), 2)]
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def parse_float(v):
    try:
        return float(str(v).replace(',', '.').replace('m', '').strip())
    except Exception:
        return None


def classify_building(tags, area, cx, cz):
    bt = tags.get('building') or 'yes'
    if bt == 'yes':
        bt = tags.get('amenity') or tags.get('shop') or tags.get('tourism') or tags.get('office') or 'yes'
    name = tags.get('name') or tags.get('name:id') or tags.get('name:en') or ''
    lv = attrs_int(tags.get('building:levels'))
    h_raw = parse_float(tags.get('height'))
    mh = parse_float(tags.get('min_height'))
    if mh is None:
        mh = (attrs_int(tags.get('building:min_level')) or 0) * 3.5
    fl = 3.5
    if bt in ('office', 'commercial', 'hotel', 'mall', 'retail', 'hospital'):
        fl = 4.0 if (lv and lv >= 12) else 3.8
    elif bt in ('house', 'residential', 'detached', 'terrace', 'semidetached_house'):
        fl = 3.2
    elif bt in ('stadium', 'warehouse', 'industrial', 'hangar', 'transportation', 'train_station'):
        fl = 4.5
    if h_raw is not None and h_raw >= 2.0:
        h, hs = min(380.0, h_raw), 2
        if lv and lv > 0:
            fl = max(2.6, min(6.5, round(h / lv, 2)))
    elif lv is not None and lv >= 1:
        h, hs = round(lv * fl, 1), 1
    else:
        hs = 0
        if bt in ('stadium', 'sports_centre', 'sports_hall'):
            h = 22.0 if area > 4000 else 12.0
        elif bt in ('mall', 'retail', 'commercial') and area > 2500:
            h = 20.0
        elif bt in ('office', 'hotel', 'apartments') and area > 800:
            h = 30.0 if 1185 < cx < 2520 and 1260 < cz < 5040 else 24.0
        elif bt in ('mosque', 'church', 'cathedral', 'place_of_worship'):
            h = 11.0 if area > 400 else 8.0
        elif bt in ('school', 'university', 'college', 'hospital', 'government', 'public'):
            h = 12.0 if area > 700 else 8.0
        elif bt in ('roof', 'canopy', 'shelter', 'kiosk', 'hut', 'garage', 'shed'):
            h = 4.0
        elif bt in ('train_station', 'transportation'):
            h = 11.0
        elif area > 2200:
            h = 16.0
        elif area > 700:
            h = 11.5
        elif area > 260:
            h = 8.0
        else:
            h = 5.5 if area > 80 else 4.2
    if bt in ('industrial', 'warehouse', 'hangar', 'roof', 'power_substation', 'transportation'):
        st, rf = 5, 2 if bt in ('industrial', 'warehouse', 'hangar') else 0
    elif h >= 42.0:
        st, rf = 2, 0
    elif bt in ('office', 'bank', 'hotel', 'mall') or 'tower' in name.lower() or 'plaza' in name.lower():
        st, rf = (2 if h >= 28.0 else 0), 0
    elif bt in ('apartments', 'commercial', 'retail', 'supermarket', 'shop', 'ruko') or (h >= 12.0 and area > 180):
        st, rf = (3 if h < 28.0 else 0), 0
    elif bt in ('government', 'public', 'school', 'university', 'college', 'hospital', 'clinic', 'mosque', 'church'):
        st, rf = 1, 1 if (h <= 14.0 and bt not in ('hospital', 'mosque')) else 0
    elif h <= 10.5 and area < 480:
        st, rf = 6, 1
    else:
        st, rf = 1, 0 if h > 11.0 else 1
    rec = {'h': round(h, 1), 'st': st, 'rf': rf, 'fl': round(fl, 2), 'hs': hs}
    if lv:
        rec['lv'] = lv
    if name:
        rec['n'] = name
    if bt != 'yes':
        rec['t'] = bt
    if mh and mh > 0.2:
        rec['mh'] = round(mh, 1)
    if tags.get('building:colour'):
        rec['c'] = tags['building:colour']
    if tags.get('roof:colour'):
        rec['rc'] = tags['roof:colour']
    if bt == 'mosque' or tags.get('roof:shape') == 'dome' or 'masjid' in name.lower():
        rec['dome'] = 1
    return rec


def attrs_int(v):
    f = parse_float(v)
    return int(round(f)) if f is not None else None


def provenance_fields(rec):
    return {
        'prov': 'osm-pbf',
        'cf': rec.get('confidence', {}).get('height', 'missing'),
        'srcv': rec.get('version'),
        'ts': rec.get('prov', {}).get('timestamp'),
    }


def runtime_polygon_record(rec, rings, piece_id, part=False):
    outer = rings[0]
    pts = [(outer[i] * QD, outer[i + 1] * QD) for i in range(0, len(outer), 2)]
    area = abs(ring_area(pts))
    cx, cz = centroid_ring_flat(outer)
    if part:
        tags = rec['tags']
        h = parse_float(tags.get('height'))
        lv = attrs_int(tags.get('building:levels'))
        mh = rec['attrs'].get('minHeight') or 0
        out = {
            'k': 'p', 'r': rings, 'h': round(min(380.0, h if h and h >= 2 else (lv * 3.8 if lv else 14.0)), 1),
            'mh': round(mh, 1), 'id': piece_id, 'hs': 2 if h else (1 if lv else 0), 'fl': 3.8,
        }
        if tags.get('name'):
            out['n'] = tags['name']
        if tags.get('building:colour'):
            out['c'] = tags['building:colour']
    else:
        out = {'k': 'b', 'r': rings, 'id': piece_id, **classify_building(rec['tags'], area, cx, cz)}
    out.update(provenance_fields(rec))
    return out


def runtime_area_record(rec, rings, piece_id):
    out = {'k': 'a', 't': rec['attrs'].get('surface') or 'gr', 'r': rings, 'id': piece_id}
    if rec['tags'].get('name'):
        out['n'] = rec['tags']['name']
    out.update(provenance_fields(rec))
    return out


def runtime_road_record(rec, line, rid):
    a = rec['attrs']
    cls = a['class']
    out = {'k': 'r', 'c': cls, 'w': round(a['width'], 1), 'ln': a['lanes'], 'o': a['oneway'], 'p': clean_quant_line(list(line.coords)), 'id': rid}
    if not out['p']:
        return None
    if rec['tags'].get('name') or rec['tags'].get('ref'):
        out['n'] = rec['tags'].get('name') or rec['tags'].get('ref')
    layer = a.get('layer') or 0
    if a.get('bridge') or layer >= 1:
        out['y'] = 6.5 if (layer >= 1 or cls in ('motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'busway')) else 1.0
        if layer:
            out['ly'] = layer
    if a.get('ramp'):
        out['rp'] = 1
    for src, dst in (('turnLanes', 'tl'), ('turnLanesForward', 'tlF'), ('turnLanesBackward', 'tlB')):
        if a.get(src):
            out[dst] = a[src]
    out.update(provenance_fields(rec))
    return out


def runtime_rail_record(rec, line, rid):
    a = rec['attrs']
    p = clean_quant_line(list(line.coords))
    if not p:
        return None
    out = {'k': 'l', 'p': p, 'id': rid, 'y': a.get('y') or 0, 'n': rec['tags'].get('name') or ('MRT Jakarta Jalur Utara-Selatan' if a.get('railway') == 'subway' else 'Jalur Kereta Api KRL')}
    out.update(provenance_fields(rec))
    return out


def runtime_water_record(rec, line, rid):
    a = rec['attrs']
    p = clean_quant_line(list(line.coords))
    if not p:
        return None
    out = {'k': 'w', 'w': round(a.get('width') or 4.5, 1), 'p': p, 'id': rid, 't': a.get('waterway')}
    if rec['tags'].get('name'):
        out['n'] = rec['tags']['name']
    out.update(provenance_fields(rec))
    return out


def bbox_flat(flat):
    xs = flat[0::2]
    zs = flat[1::2]
    return [min(xs) * QD, min(zs) * QD, max(xs) * QD, max(zs) * QD]


def flat_poly_ring(flat):
    return [(flat[i] * QD, flat[i + 1] * QD) for i in range(0, len(flat), 2)]


def record_geom(rec):
    if not rec.get('r') or not rec['r'][0]:
        return None
    outer = flat_poly_ring(rec['r'][0])
    holes = [flat_poly_ring(x) for x in rec['r'][1:]]
    try:
        return Polygon(outer, holes)
    except Exception:
        return None


def main():
    old = load_gz(SOURCE)
    canon = load_gz(CANON)
    stats = defaultdict(int)
    stats['rejections'] = []
    out = copy.deepcopy(old)
    meta = copy.deepcopy(old[0])
    meta['slab'] = RECT_SLAB
    meta['ts'] = canon.get('sourceTimestampMax', meta.get('ts', '')).replace(' ', 'T').replace('+00:00', 'Z')
    meta['src'] = 'OpenStreetMap contributors, ODbL; canonical osmium/PBF fusion pilot x>=1185,z=1260..5040 merged into curated core.'
    meta['coverage'] = {'core': CORE, 'pilotCandidate': PILOT, 'expansion': EXPANSION, 'union': 'core∪pilotCandidate'}
    meta['fusion'] = {'source': 'osm-pbf-canonical', 'unit': canon.get('unit'), 'canonicalRecords': len(canon.get('records', []))}
    out[0] = meta

    singletons = {}
    rows = []
    old_index = {}
    legacy_rows = []
    for rec in out[1:]:
        k = rec.get('k')
        if k in ('trees', 'roof', 'hi', 'sig', 'sigMeta', 'stopSigns', 'giveWay', 'turnRest', 'xw', 'stop', 'flag', 'fount', 'bar', 'lu', 'art'):
            singletons[k] = rec
        elif rec.get('id'):
            rec['_lg'] = 1
            legacy_rows.append(rec)
        else:
            rec['_lg'] = 1
            legacy_rows.append(rec)

    part_ids = {r['id'] for r in legacy_rows if r.get('k') == 'p' and r.get('id')}
    built_or_part_ids = {r['id'] for r in legacy_rows if r.get('k') in ('b', 'p') and r.get('id')}
    seen_ids = set()
    dropped_shadow_shells = 0
    dropped_exact_dupes = 0
    suffixed_legacy = 0
    for rec in legacy_rows:
        if rec.get('k') == 'b' and rec.get('id') in part_ids:
            dropped_shadow_shells += 1
            continue
        if rec.get('k') == 'a' and rec.get('id') in built_or_part_ids:
            rec['id'] += '_surface'
            rec['mp'] = rec['id'].removesuffix('_surface')
            suffixed_legacy += 1
        rid = rec.get('id')
        if rid and rid in seen_ids:
            prior = next((x for x in rows if x.get('id') == rid), None)
            if prior and prior.get('k') == rec.get('k') and json.dumps({k: v for k, v in prior.items() if k not in ('_lg',)}, sort_keys=True, separators=(',', ':')) == json.dumps({k: v for k, v in rec.items() if k not in ('_lg',)}, sort_keys=True, separators=(',', ':')):
                dropped_exact_dupes += 1
                continue
            base = rid
            token = '_seg' if rec.get('k') in ('r', 'l', 'w') else '_u'
            n = 1
            while f'{base}{token}{n}' in seen_ids:
                n += 1
            rec['id'] = f'{base}{token}{n}'
            rec['mp'] = base
            rid = rec['id']
            suffixed_legacy += 1
        if rid:
            seen_ids.add(rid)
            old_index[(rec.get('k'), rid)] = len(rows)
        rows.append(rec)
    stats['legacyShadowShellsDropped'] = dropped_shadow_shells
    stats['legacyExactDuplicatesDropped'] = dropped_exact_dupes
    stats['legacyIdsSuffixed'] = suffixed_legacy

    def replace_or_add(rec):
        key = (rec['k'], rec['id'])
        if key in old_index:
            rows[old_index[key]] = rec
            stats['replaced'] += 1
        else:
            old_index[key] = len(rows)
            rows.append(rec)
            stats['added'] += 1

    def reject(rec, reason, evidence=None):
        stats[reason] += 1
        stats['rejections'].append({'id': rec.get('id'), 'kind': rec.get('kind'), 'reason': reason, 'evidence': evidence})

    def add_polygon_pieces(rec, pieces, part=False, area=False):
        if not pieces:
            reject(rec, 'clipped_empty')
            return []
        emitted = []
        grouped = defaultdict(list)
        for outer_index, geom in pieces:
            grouped[outer_index].append(geom)
        for outer_index in sorted(grouped):
            outer_pieces = sorted(grouped[outer_index], key=lambda g: g.area, reverse=True)
            for piece_index, geom in enumerate(outer_pieces):
                rings = polygon_rings(geom, stats)
                if not rings:
                    continue
                piece_id = rec['id'] if outer_index == 0 else f"{rec['id']}_o{outer_index}"
                if piece_index:
                    piece_id += f"_u{piece_index}"
                rr = runtime_polygon_record(rec, rings, piece_id, part=part) if not area else runtime_area_record(rec, rings, piece_id)
                if area and rec['id'] in area_collision_ids:
                    rr['id'] = piece_id + '_surface'
                if piece_id != rec['id'] or rr['id'] != piece_id:
                    rr['mp'] = rec['id']
                replace_or_add(rr)
                emitted.append(rr)
        if not emitted:
            reject(rec, 'clipped_degenerate')
        return emitted

    canonical = [r for r in canon.get('records', []) if r.get('zoneFlags', {}).get('expansion')]
    stats['canonicalExpansion'] = len(canonical)
    canonical_kinds = defaultdict(set)
    for cr in canon.get('records', []):
        canonical_kinds[cr['id']].add(cr['kind'])
    area_collision_ids = {cid for cid, kinds in canonical_kinds.items() if ('area' in kinds or 'fountainArea' in kinds) and len(kinds) > 1}
    building_rows = {}
    part_rows = {}

    for rec in canonical:
        if rec['kind'] not in ('building', 'part', 'area', 'fountainArea'):
            continue
        pieces = clip_canonical_polygon(rec, stats)
        if rec['kind'] == 'building':
            emitted = add_polygon_pieces(rec, pieces, part=False)
            for rr in emitted:
                building_rows[rr['id']] = rr
        elif rec['kind'] == 'part':
            emitted = add_polygon_pieces(rec, pieces, part=True)
            for rr in emitted:
                part_rows[rr['id']] = rr
        elif rec['attrs'].get('surface') or rec['kind'] == 'fountainArea':
            add_polygon_pieces(rec, pieces, area=True)

    # Exact building:part ownership: containment/intersection plus vertical overlap, never centroid-only.
    parent_candidates = list(building_rows.values())
    assigned = 0
    for part in part_rows.values():
        pg = record_geom(part)
        if pg is None:
            reject({'id': part['id'], 'kind': 'part'}, 'part_invalid_runtime_geometry')
            continue
        best = None
        for parent in parent_candidates:
            if part.get('mh', 0) >= parent.get('h', 1e9) or parent.get('mh', 0) >= part.get('h', 1e9):
                continue
            bg = record_geom(parent)
            if bg is None or not bg.intersects(pg):
                continue
            try:
                inter = bg.intersection(pg).area
            except Exception:
                continue
            coverage = inter / max(pg.area, 1e-9)
            containment = inter / max(min(pg.area, bg.area), 1e-9)
            score = (coverage, containment, inter)
            if coverage >= 0.35 and (best is None or score > best[0]):
                best = (score, parent)
        if best:
            part['pid'] = best[1]['id']
            best[1]['hp'] = 1
            assigned += 1
        else:
            stats['rejections'].append({'id': part['id'], 'kind': 'part', 'reason': 'orphan_part_retained', 'evidence': 'no exact polygon parent with vertical overlap'})
            stats['orphanParts'] += 1
    stats['partsAssigned'] = assigned

    # Lines: replace legacy clipped seam ways with full canonical union-clipped geometry.
    line_stats = {'road': 0, 'rail': 0, 'waterway': 0, 'crosswalk': 0, 'barrier': 0}
    for rec in canonical:
        kind = rec['kind']
        if kind not in ('road', 'rail', 'waterway', 'crosswalk', 'barrier'):
            continue
        if rec['attrs'].get('tunnel') and kind in ('road', 'rail', 'waterway'):
            reject(rec, 'surface_suppressed_tunnel', rec['attrs'])
            continue
        lines = clip_canonical_line(rec, EXP_BOX if kind in ('crosswalk', 'barrier') else UNION)
        if not lines:
            reject(rec, 'clipped_empty_line')
            continue
        emitted = 0
        for si, line in enumerate(lines):
            rid = rec['id'] if si == 0 else f"{rec['id']}_{si}"
            maker = {'road': runtime_road_record, 'rail': runtime_rail_record, 'waterway': runtime_water_record}.get(kind)
            if maker:
                rr = maker(rec, line, rid)
                if rr:
                    if rid != rec['id']:
                        rr['mp'] = rec['id']
                    replace_or_add(rr)
                    emitted += 1
            elif kind == 'crosswalk':
                qline = clean_quant_line(list(line.coords))
                if qline:
                    singletons.setdefault('xw', {'k': 'xw', 'd': []})['d'].append(qline)
                    emitted += 1
            elif kind == 'barrier':
                qline = clean_quant_line(list(line.coords))
                if qline:
                    singletons.setdefault('bar', {'k': 'bar', 'd': []})['d'].append({'k': rec['attrs'].get('barrier'), 'h': rec['attrs'].get('height'), 'p': qline})
                    emitted += 1
        if emitted:
            line_stats[kind] += emitted
        else:
            reject(rec, 'clipped_degenerate_line')

    # Point semantics and tree rows inside the expansion rectangle only; old core already owns the west side.
    def in_expansion_point(x, z):
        return EXPANSION[0] <= x <= EXPANSION[2] and EXPANSION[1] <= z <= EXPANSION[3]

    def point_rec(rec):
        p = rec['geom']['point']
        return p[0] / 1000.0, p[1] / 1000.0

    existing_stops = {(round(s[0]), round(s[1]), s[2] if len(s) > 2 else '') for s in singletons.get('stop', {}).get('d', [])}
    tree_pts = singletons.setdefault('trees', {'k': 'trees', 'd': []})['d']
    sig = singletons.setdefault('sig', {'k': 'sig', 'd': []})['d']
    sigmeta = singletons.setdefault('sigMeta', {'k': 'sigMeta', 'd': []})['d']
    stop_signs = singletons.setdefault('stopSigns', {'k': 'stopSigns', 'd': []})['d']
    give_way = singletons.setdefault('giveWay', {'k': 'giveWay', 'd': []})['d']
    stop = singletons.setdefault('stop', {'k': 'stop', 'd': []})['d']
    flag = singletons.setdefault('flag', {'k': 'flag', 'd': []})['d']
    fount = singletons.setdefault('fount', {'k': 'fount', 'n': [], 'p': []})
    art = singletons.setdefault('art', {'k': 'art', 'd': []})['d']

    for rec in canonical:
        kind = rec['kind']
        if kind == 'treeRow':
            pts = mm_line(rec['geom']['points'])
            total = 0
            for a, b in zip(pts, pts[1:]):
                length = math.hypot(b[0] - a[0], b[1] - a[1])
                steps = max(1, int(length / 9.0))
                for k in range(steps):
                    u = k / max(1, steps)
                    x, z = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
                    if in_expansion_point(x, z):
                        tree_pts.extend((q_val(x), q_val(z), (int(rec['id'][1:]) + k) % 4, 1))
                        total += 1
            if total:
                stats['treeRowTrees'] += total
            continue
        if rec['geom']['type'] != 'point':
            continue
        x, z = point_rec(rec)
        if not in_expansion_point(x, z):
            continue
        qx, qz = q_val(x), q_val(z)
        tags = rec['tags']
        if kind == 'tree':
            leaf = (tags.get('leaf_type') or '').lower()
            genus = (tags.get('genus') or tags.get('species') or '').lower()
            sp = 3 if ('palm' in leaf or 'palm' in genus or 'roystonea' in genus) else int(rec['id'][1:]) % 3
            tree_pts.extend((qx, qz, sp, 0))
            stats['trees'] += 1
        elif kind in ('signal', 'crossingNode') and (kind == 'signal' or tags.get('crossing') in ('traffic_signals', 'pelican')):
            sig.extend((qx, qz))
            m = {'id': rec['id'], 'qx': qx, 'qz': qz}
            if rec['attrs'].get('direction'):
                m['dir'] = rec['attrs']['direction']
            if tags.get('crossing') in ('traffic_signals', 'pelican', 'toucan') or tags.get('traffic_signals') == 'pedestrian_crossing':
                m['cross'] = 1
            sigmeta.append(m)
            stats['signals'] += 1
        elif kind == 'stopSign':
            stop_signs.append({'id': rec['id'], 'qx': qx, 'qz': qz, 'dir': rec['attrs'].get('direction') or ''})
        elif kind == 'giveWay':
            give_way.append({'id': rec['id'], 'qx': qx, 'qz': qz, 'dir': rec['attrs'].get('direction') or ''})
        elif kind == 'transitStop':
            nm = tags.get('name') or ''
            key = (round(qx), round(qz), nm)
            if nm and key not in existing_stops:
                stop.append([qx, qz, nm])
                existing_stops.add(key)
                stats['transitStops'] += 1
        elif kind == 'fountain':
            fount.setdefault('n', []).append([qx, qz, tags.get('name') or ''])
        elif kind == 'artwork' and tags.get('name'):
            art.append([qx, qz, tags['name'], tags.get('historic') or 'artwork'])
        elif kind == 'flagpole':
            flag.extend((qx, qz))

    # Forest polygons seed deterministic ecological fill inside the expansion only.
    for rec in canonical:
        if rec['kind'] != 'area' or rec['attrs'].get('surface') != 'fo':
            continue
        pieces = clip_canonical_polygon(rec, stats)
        for _, geom in pieces:
            if geom.area < 600:
                continue
            minx, minz, maxx, maxz = geom.bounds
            z = max(EXPANSION[1] + 4, minz + 6)
            while z < maxz - 4:
                x = minx + 6
                while x < maxx - 4:
                    if in_expansion_point(x, z) and geom.covers(Point(x, z)):
                        tree_pts.extend((q_val(x), q_val(z), int(abs(x * 3 + z * 5)) % 4, 2))
                        stats['forestSeedTrees'] += 1
                    x += 15.0
                z += 15.0

    # Turn restrictions touching expansion roads are retained as network semantics.
    tr_src = next((r for r in canon.get('records', []) if r.get('kind') == 'turnRestrictions'), None)
    if tr_src:
        expansion_ids = {r['id'] for r in canonical if r['kind'] == 'road'}
        items = [x for x in tr_src.get('items', []) if x.get('from') in expansion_ids or x.get('to') in expansion_ids]
        if items:
            cur = singletons.setdefault('turnRest', {'k': 'turnRest', 'd': []})
            known = {(x.get('from'), x.get('via'), x.get('to'), x.get('kind')) for x in cur['d']}
            for x in items:
                key = (x.get('from'), x.get('via'), x.get('to'), x.get('kind'))
                if key not in known:
                    cur['d'].append({k: x.get(k) for k in ('id', 'from', 'via', 'to', 'kind')})
                    known.add(key)
            stats['turnRestrictions'] = len(items)

    # Landuse tint layer from exact clipped polygons.
    lu = singletons.setdefault('lu', {'k': 'lu', 'd': []})['d']
    for rec in canonical:
        if rec['kind'] != 'area' or not rec['attrs'].get('landuse'):
            continue
        pieces = clip_canonical_polygon(rec, stats)
        for _, geom in pieces:
            if geom.area < 400:
                continue
            rings = polygon_rings(geom, stats)
            if rings:
                row = {'t': rec['attrs']['landuse'], 'r': rings[0]}
                if rec['tags'].get('name'):
                    row['n'] = rec['tags']['name']
                lu.append(row)
                stats['landuse'] += 1

    # Validate source-to-output identity uniqueness before writing.
    seen = set()
    duplicate = []
    for rec in rows:
        rid = rec.get('id')
        if not rid:
            continue
        if rid in seen:
            duplicate.append(rid)
        seen.add(rid)
    if duplicate:
        raise RuntimeError('duplicate output ids: ' + ','.join(duplicate[:10]))
    for required in ('w176433009', 'w208651820'):
        if not any(r.get('id') == required for r in rows):
            raise RuntimeError('missing pilot anchor ' + required)

    # Seam continuity evidence: portals touching x=1185 in the output inside the pilot z range.
    seam = {'roadPortalVertices': 0, 'railPortalVertices': 0, 'waterPortalVertices': 0, 'mergedBaseIds': stats['replaced']}
    for rec in rows:
        pts = rec.get('p')
        if not pts:
            continue
        hit = 0
        for i in range(0, len(pts), 2):
            x, z = pts[i] * QD, pts[i + 1] * QD
            if abs(x - 1185.0) <= 0.75 and EXPANSION[1] <= z <= EXPANSION[3]:
                hit += 1
        if hit:
            if rec['k'] == 'r':
                seam['roadPortalVertices'] += hit
            elif rec['k'] == 'l':
                seam['railPortalVertices'] += hit
            elif rec['k'] == 'w':
                seam['waterPortalVertices'] += hit

    for rec in rows:
        rec.pop('_lg', None)
    result = [meta] + rows + [singletons[k] for k in ('trees', 'roof', 'hi', 'sig', 'sigMeta', 'stopSigns', 'giveWay', 'turnRest', 'xw', 'stop', 'flag', 'fount', 'bar', 'lu', 'art') if k in singletons]
    write_gz(OUT, result)
    stats['outputRecords'] = len(result)
    stats['outputBytes'] = os.path.getsize(OUT)
    stats['lineStats'] = line_stats
    stats['seam'] = seam
    stats['countsOut'] = dict((k, sum(1 for r in rows if r.get('k') == k)) for k in ('b', 'p', 'r', 'l', 'w', 'a'))
    stats['holesOut'] = sum(max(0, len(r.get('r', [])) - 1) for r in rows if r.get('k') in ('b', 'p', 'a'))
    stats['multiPieceIds'] = sum(1 for r in rows if '_o' in str(r.get('id', '')) or '_u' in str(r.get('id', '')))
    clean_stats = {k: v for k, v in stats.items() if k != 'rejections'}
    clean_stats['rejections'] = stats['rejections']
    with open(COVERAGE, 'w', encoding='utf-8') as f:
        json.dump(clean_stats, f, indent=2)
    print(json.dumps({k: clean_stats.get(k, 0) for k in ('canonicalExpansion', 'added', 'replaced', 'outputRecords', 'outputBytes', 'countsOut', 'seam', 'partsAssigned', 'orphanParts', 'holesOut', 'invalidRepaired', 'invalidRejected')}))


if __name__ == '__main__':
    main()
