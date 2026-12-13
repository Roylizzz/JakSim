#!/usr/bin/env python3
"""Compile canonical OSM-PBF core records into JakSim's compact runtime extract.

This is a parallel migration artifact, not a replacement for public/data/jakpus.json.gz.
Canonical PBF owns geometry and current OSM semantics. Legacy rows may contribute curated
visual/style attributes and unprovenanced legacy heights only when canonical height evidence
is absent; both paths are explicit in heightSource and the audit sidecar.
"""
import copy
import gzip
import hashlib
import json
import math
import os
import re
from collections import Counter, defaultdict

from shapely import set_precision
from shapely.geometry import LineString, Point, Polygon, box
from shapely.geometry.polygon import orient as orient_polygon
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree
from shapely.validation import make_valid

LON0, LAT0, KX, KZ, QD = 106.82752125, -6.1836195, 110672.31793973382, 110574.0, 0.5
SOURCE = os.environ.get('LEGACY_CORE', 'public/data/jakpus.json.gz')
CANON = os.environ.get('CANON_PATH', 'public/data/osm-fusion.json.gz')
OUT = os.environ.get('CANONICAL_CORE_OUT', 'public/data/jakpus-canonical.json.gz')
AUDIT = os.environ.get('CANONICAL_CORE_AUDIT', 'public/data/jakpus-canonical-migration.json.gz')
CORE = [-4450.0, -1985.0, 1185.0, 7150.0]
CORE_BOX = box(*CORE)
LINE_KIND = {'road': 'r', 'rail': 'l', 'waterway': 'w'}
EXPECTED_CANON_KIND = {'b': 'building', 'p': 'part', 'r': 'road', 'l': 'rail', 'w': 'waterway', 'a': 'area'}
MANUAL_SINGLETON_KINDS = ('roof', 'hi')
SINGLETON_ORDER = (
    'trees', 'treeMeta', 'roof', 'hi', 'sig', 'sigMeta', 'stopSigns', 'giveWay', 'turnRest',
    'xw', 'xwMeta', 'stop', 'stopMeta', 'flag', 'fount', 'bar', 'lu', 'art', 'artMeta', 'platform', 'poi'
)


def load_gz(path):
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        return json.load(f)


def write_gz(path, data):
    tmp = path + '.tmp'
    with gzip.open(tmp, 'wt', encoding='utf-8', compresslevel=6) as f:
        json.dump(data, f, separators=(',', ':'), ensure_ascii=False)
    os.replace(tmp, path)


def mm_line(flat):
    return [(flat[i] / 1000.0, flat[i + 1] / 1000.0) for i in range(0, len(flat), 2)]


def q_val(v):
    return int(round(v / QD))


def ring_area(ring):
    return sum(x * z2 - x2 * z for (x, z), (x2, z2) in zip(ring, ring[1:] + ring[:1])) / 2.0


def extract_polygons(geom, out=None):
    out = [] if out is None else out
    if geom.is_empty:
        return out
    if geom.geom_type == 'Polygon':
        if geom.area > 0:
            out.append(geom)
    elif geom.geom_type == 'MultiPolygon':
        out.extend(g for g in geom.geoms if g.area > 0)
    elif geom.geom_type == 'GeometryCollection':
        for g in geom.geoms:
            extract_polygons(g, out)
    return out


def extract_lines(geom, out=None):
    out = [] if out is None else out
    if geom.is_empty:
        return out
    if geom.geom_type == 'LineString':
        if geom.length > 0.2:
            out.append(geom)
    elif geom.geom_type == 'MultiLineString':
        out.extend(g for g in geom.geoms if g.length > 0.2)
    elif geom.geom_type == 'GeometryCollection':
        for g in geom.geoms:
            extract_lines(g, out)
    return out


def clean_quant_ring(ring, min_area):
    q = []
    for x, z in ring:
        qx, qz = q_val(x), q_val(z)
        if not q or q[-1] != (qx, qz):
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


def runtime_rings(poly, stats, rec_id, outer_min_area=2.0, hole_min_area=0.5):
    poly = orient_polygon(poly, sign=1.0)
    outer = clean_quant_ring(list(poly.exterior.coords)[:-1], outer_min_area)
    if outer is None:
        stats['quantized_degenerate_outer'] += 1
        return None
    rings = [outer]
    for interior in poly.interiors:
        hole = clean_quant_ring(list(interior.coords)[:-1], hole_min_area)
        if hole is None:
            stats['holes_lost_quantization'] += 1
            stats['hole_losses'].append({'id': rec_id, 'reason': 'hole_below_runtime_quantization_or_degenerate'})
        else:
            rings.append(hole)
    return rings


def polygon_source_geom(rec):
    parts = []
    for part in rec['geom'].get('rings') or []:
        if not part:
            continue
        try:
            geom = Polygon(mm_line(part[0]), [mm_line(x) for x in part[1:]])
            if not geom.is_valid:
                geom = make_valid(geom)
            parts.extend(extract_polygons(geom))
        except Exception:
            continue
    return unary_union(parts) if parts else None


def canonical_polygon_pieces(rec, stats, reject):
    pieces = []
    clip_info = stats.setdefault('clipEvidence', {}).setdefault(rec['id'], {'clippedArea': 0.0, 'quantizedArea': 0.0})
    for outer_index, part in enumerate(rec['geom'].get('rings') or []):
        if not part:
            continue
        try:
            geom = Polygon(mm_line(part[0]), [mm_line(x) for x in part[1:]])
            if not geom.is_valid:
                stats['invalid_repaired'] += 1
                geom = make_valid(geom)
        except Exception as exc:
            stats['invalid_rejected'] += 1
            reject(rec, 'invalid_source_polygon', {'error': str(exc), 'outerIndex': outer_index, **rec_evidence(rec)})
            continue
        clipped = geom.intersection(CORE_BOX)
        raw_pieces = extract_polygons(clipped)
        clip_info['clippedArea'] += sum(p.area for p in raw_pieces)
        for raw_piece in raw_pieces:
            try:
                qgeom = set_precision(raw_piece, QD, mode='valid_output')
            except Exception as exc:
                stats['precision_rejected'] += 1
                reject(rec, 'precision_rejected', {'error': str(exc), 'outerIndex': outer_index, **rec_evidence(rec)})
                continue
            for piece in extract_polygons(qgeom):
                clip_info['quantizedArea'] += piece.area
                pieces.append((outer_index, piece))
    source_area = float((rec.get('attrs') or {}).get('area') or 0.0)
    clip_info['clippedArea'] = round(clip_info['clippedArea'], 3)
    clip_info['quantizedArea'] = round(clip_info['quantizedArea'], 3)
    clip_info['clipFraction'] = round(clip_info['clippedArea'] / source_area, 5) if source_area > 0 else None
    clip_info['boundaryClipped'] = clip_info['clippedArea'] + 0.01 < source_area if source_area > 0 else False
    grouped = defaultdict(list)
    for outer_index, piece in pieces:
        grouped[outer_index].append(piece)
    ordered = []
    for outer_index in sorted(grouped):
        for piece_index, piece in enumerate(sorted(grouped[outer_index], key=lambda g: (-g.area, g.bounds))):
            ordered.append((outer_index, piece_index, piece))
    return ordered


def canonical_line_pieces(rec):
    pts = mm_line(rec['geom'].get('points') or [])
    if len(pts) < 2:
        return []
    line = LineString(pts)
    inter = line.intersection(CORE_BOX)
    lines = extract_lines(inter)
    lines.sort(key=lambda g: (line.project(Point(g.coords[0])), g.bounds))
    return lines


def clean_quant_line(line):
    q = []
    for x, z in line.coords:
        qx, qz = q_val(x), q_val(z)
        if not q or q[-1] != (qx, qz):
            q.append((qx, qz))
    if len(q) < 2:
        return None
    flat = []
    for x, z in q:
        flat.extend((x, z))
    return flat


def reverse_flat_line(flat):
    pts = [(flat[i], flat[i + 1]) for i in range(0, len(flat), 2)]
    pts.reverse()
    out = []
    for x, z in pts:
        out.extend((x, z))
    return out


def parse_float(v):
    try:
        return float(str(v).replace(',', '.').replace('m', '').strip())
    except Exception:
        return None


def valid_height(v):
    return v is not None and 2.5 <= float(v) <= 500.0


def valid_levels(v):
    try:
        return v is not None and 1 <= int(v) <= 220
    except Exception:
        return False


def flat_polygon(flat):
    return [(flat[i] * QD, flat[i + 1] * QD) for i in range(0, len(flat), 2)]


def flat_ring_area(flat):
    return abs(ring_area(flat_polygon(flat)))


def flat_ring_centroid(flat):
    pts = flat_polygon(flat)
    return (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))


def flat_line_midpoint(flat):
    if not flat:
        return (0.0, 0.0)
    mid = (len(flat) // 4) * 2
    return (flat[mid] * QD, flat[mid + 1] * QD)


def record_geom(rec):
    if not rec.get('r') or not rec['r'][0]:
        return None
    try:
        geom = Polygon(flat_polygon(rec['r'][0]), [flat_polygon(x) for x in rec['r'][1:]])
        return geom if geom.is_valid else make_valid(geom)
    except Exception:
        return None


def building_type(tags):
    bt = tags.get('building') or 'yes'
    if bt == 'yes':
        bt = tags.get('amenity') or tags.get('shop') or tags.get('tourism') or tags.get('office') or 'yes'
    return bt


def floor_height_for(bt, lv=None):
    fl = 3.5
    if bt in ('office', 'commercial', 'hotel', 'mall', 'retail', 'hospital'):
        fl = 4.0 if (lv and lv >= 12) else 3.8
    elif bt in ('house', 'residential', 'detached', 'terrace', 'semidetached_house'):
        fl = 3.2
    elif bt in ('stadium', 'warehouse', 'industrial', 'hangar', 'transportation', 'train_station'):
        fl = 4.5
    return fl


def fallback_height(bt, area):
    if bt in ('stadium', 'sports_centre', 'sports_hall'):
        return 22.0 if area > 4000 else 12.0
    if bt in ('mall', 'retail', 'commercial') and area > 2500:
        return 20.0
    if bt in ('office', 'hotel', 'apartments') and area > 800:
        return 24.0
    if bt in ('mosque', 'church', 'cathedral', 'place_of_worship'):
        return 11.0 if area > 400 else 8.0
    if bt in ('school', 'university', 'college', 'hospital', 'government', 'public'):
        return 12.0 if area > 700 else 8.0
    if bt in ('roof', 'canopy', 'shelter', 'kiosk', 'hut', 'garage', 'shed'):
        return 4.0
    if bt in ('train_station', 'transportation'):
        return 11.0
    if area > 2200:
        return 16.0
    if area > 700:
        return 11.5
    if area > 260:
        return 8.0
    return 5.5 if area > 80 else 4.2


def style_fields(bt, h, area, name):
    low_name = (name or '').lower()
    if bt in ('industrial', 'warehouse', 'hangar', 'roof', 'power_substation', 'transportation'):
        st, rf = 5, 2 if bt in ('industrial', 'warehouse', 'hangar') else 0
    elif h >= 42.0:
        st, rf = 2, 0
    elif bt in ('office', 'bank', 'hotel', 'mall') or 'tower' in low_name or 'plaza' in low_name:
        st, rf = (2 if h >= 28.0 else 0), 0
    elif bt in ('apartments', 'commercial', 'retail', 'supermarket', 'shop', 'ruko') or (h >= 12.0 and area > 180):
        st, rf = (3 if h < 28.0 else 0), 0
    elif bt in ('government', 'public', 'school', 'university', 'college', 'hospital', 'clinic', 'mosque', 'church'):
        st, rf = 1, 1 if (h <= 14.0 and bt not in ('hospital', 'mosque')) else 0
    elif h <= 10.5 and area < 480:
        st, rf = 6, 1
    else:
        st, rf = 1, 0 if h > 11.0 else 1
    return st, rf


def height_fields(rec, legacy, bt, area, stats):
    attrs = rec['attrs']
    h_exact = attrs.get('height')
    lv = attrs.get('levels')
    min_h = float(attrs.get('minHeight') or 0.0)
    legacy_fl = None
    if legacy:
        try:
            lf = float(legacy.get('fl') or 0)
            if 2.4 <= lf <= 7.0:
                legacy_fl = lf
        except Exception:
            pass
    fl = floor_height_for(bt, int(lv) if valid_levels(lv) else None)
    min_level = attrs.get('minLevel')
    level_count = int(lv) if valid_levels(lv) else None
    actual_levels = level_count
    min_level_conflict = False
    if level_count is not None and min_level is not None:
        if level_count > min_level:
            actual_levels = max(1, level_count - min_level)
        else:
            actual_levels = level_count
            min_level_conflict = min_h > 0
    if valid_height(h_exact):
        h = min(500.0, float(h_exact))
        if valid_levels(lv):
            extent = max(2.0, h - min_h)
            fl = max(2.6, min(6.5, round(extent / max(1, actual_levels), 2)))
        stats['height_exact_osm'] += 1
        return round(h, 1), 0, round(fl, 2), level_count if valid_levels(lv) else (legacy or {}).get('lv'), 'exact_osm_height'
    if h_exact is not None:
        stats['height_outlier_ignored'] += 1
    if valid_levels(lv):
        if min_level_conflict:
            stats['height_min_level_conflict_repaired'] += 1
            return round(min_h + level_count * fl, 1), 1, round(fl, 2), level_count, 'inferred_osm_levels_minlevel_conflict_repaired'
        stats['height_levels_osm'] += 1
        return round(level_count * fl, 1), 1, round(fl, 2), level_count, 'inferred_osm_levels'
    if legacy and valid_height(legacy.get('h')):
        stats['height_legacy_fallback'] += 1
        return round(float(legacy['h']), 1), 2, round(float(legacy.get('fl') or fl), 2), legacy.get('lv'), 'legacy_compact_height_unprovenanced'
    stats['height_heuristic_fallback'] += 1
    return round(fallback_height(bt, area), 1), 2, round(fl, 2), None, 'heuristic_type_area_estimate'


def copy_curated(out, legacy, keys):
    for key in keys:
        if key in legacy:
            out[key] = copy.deepcopy(legacy[key])


def runtime_piece_id(base, outer_index, piece_index, multi_outer, multi_piece):
    rid = base
    if multi_outer and outer_index:
        rid += f'_o{outer_index}'
    if multi_piece and piece_index:
        rid += f'_u{piece_index}'
    return rid


def base_osm_id(rid):
    return rid.split('_', 1)[0] if '_' in rid else rid


def rec_evidence(rec):
    attrs = rec.get('attrs') or {}
    tags = rec.get('tags') or {}
    return {
        'bbox': [round(x, 2) for x in rec.get('bbox') or []],
        'sourceArea': round(attrs.get('area') or 0, 3) if attrs.get('area') is not None else None,
        'outers': attrs.get('outers'), 'holes': attrs.get('holes'),
        'name': tags.get('name'), 'building': tags.get('building'), 'buildingPart': tags.get('building:part'),
    }


def vertical_overlap(a, b):
    a0 = float(a.get('mh') or 0.0)
    a1 = float(a.get('h') or 0.0)
    b0 = float(b.get('mh') or 0.0)
    b1 = float(b.get('h') or 0.0)
    # Ownership includes structural contact: a tower/part may start exactly at the parent roof.
    # Reject only clear vertical separation, not podium contact or shallow parapet overlap.
    return a0 <= b1 + 1.25 and b0 <= a1 - 0.05


def numeric_suffix_id(s):
    try:
        return int(re.sub(r'\D', '', s) or 0)
    except Exception:
        return 0


def choose_piece_fallback(rec_id, outer_index, piece_index, multi_outer, multi_piece):
    return runtime_piece_id(rec_id, outer_index, piece_index, multi_outer, multi_piece)


def tunnel_depth(layer):
    if layer is None or layer == 0:
        return -4.5
    try:
        return round(min(-3.0, float(layer) * 3.5), 1)
    except Exception:
        return -4.5


def main():
    legacy = load_gz(SOURCE)
    canon = load_gz(CANON)
    stats = Counter()
    stats['hole_losses'] = []
    stats['transitions'] = []
    rejections = []
    warnings = []
    legacy_fate_rows = []

    input_sha = hashlib.sha256()
    for path in (SOURCE, CANON, __file__):
        with open(path, 'rb') as f:
            input_sha.update(f.read())

    def reject(rec, reason, evidence=None):
        stats[reason] += 1
        clip_evidence = stats.get('clipEvidence', {}).get(rec.get('id')) if isinstance(rec, dict) else None
        if clip_evidence and isinstance(evidence, dict):
            evidence = {**clip_evidence, **evidence}
        elif clip_evidence and evidence is None:
            evidence = clip_evidence
        rejections.append({'id': rec.get('id'), 'kind': rec.get('kind'), 'reason': reason, 'evidence': evidence})

    def warn(rec, reason, evidence=None):
        stats[reason] += 1
        warnings.append({'id': rec.get('id'), 'kind': rec.get('kind'), 'reason': reason, 'evidence': evidence})

    primary = {'b', 'p', 'r', 'l', 'w', 'a'}
    legacy_rows = [row for row in legacy[1:] if isinstance(row, dict)]
    legacy_by_kind_id = {}
    legacy_ids_by_kind = defaultdict(set)
    legacy_rows_by_base_kind = defaultdict(list)
    manual_singletons = {}
    legacy_singleton_comparison = {}
    for row in legacy_rows:
        k = row.get('k')
        if k in primary and row.get('id'):
            legacy_by_kind_id[(k, row['id'])] = row
            legacy_ids_by_kind[k].add(row['id'])
            legacy_rows_by_base_kind[(k, base_osm_id(row['id']))].append(row)
        elif k not in primary:
            if k in MANUAL_SINGLETON_KINDS:
                manual_singletons[k] = copy.deepcopy(row)
            else:
                legacy_singleton_comparison[k] = row

    core_records = [r for r in canon['records'] if r.get('zoneFlags', {}).get('core')]
    canonical_kinds = defaultdict(set)
    canonical_by_id_kind = {}
    for rec in core_records:
        canonical_kinds[rec['id']].add(rec['kind'])
        canonical_by_id_kind[(rec['kind'], rec['id'])] = rec
    canonical_counts = Counter(rec['kind'] for rec in core_records)
    area_collision_ids = {rid for rid, kinds in canonical_kinds.items() if ('area' in kinds or 'fountainArea' in kinds) and len(kinds) > 1}
    stats['canonical_multi_kind_collision_ids'] = len(area_collision_ids)

    out_rows = []
    buildings = {}
    parts = {}
    geom_by_id = {}
    base_rows = defaultdict(list)
    classification_rows = []
    used_ids = set()

    def claim_unique_id(rid, rec, context):
        if rid not in used_ids:
            used_ids.add(rid)
            return rid
        original = rid
        n = 2
        while f'{original}_x{n}' in used_ids:
            n += 1
        rid = f'{original}_x{n}'
        warn(rec, 'output_id_collision_namespaced', {'context': context, 'original': original, 'assigned': rid})
        used_ids.add(rid)
        return rid

    def legacy_piece_claim(runtime_kind, base_id, geom, fallback):
        raw_candidates = legacy_rows_by_base_kind.get((runtime_kind, base_id)) or []
        candidates = []
        seen_candidate_ids = set()
        for candidate in raw_candidates:
            if candidate.get('id') in seen_candidate_ids:
                continue
            seen_candidate_ids.add(candidate.get('id'))
            candidates.append(candidate)
        if not candidates:
            return fallback, None
        cx, cz = geom.centroid.x, geom.centroid.y
        best = None
        for row in candidates:
            if row.get('_claimed'):
                continue
            rr = row.get('r')
            if rr and rr[0]:
                rcx, rcz = flat_ring_centroid(rr[0])
            elif row.get('p'):
                rcx, rcz = flat_line_midpoint(row['p'])
            else:
                continue
            dist = math.hypot(rcx - cx, rcz - cz)
            # Exact base row is preferred for the dominant first piece, then nearest suffix fragments.
            rank = (0 if row['id'] == base_id else 1, dist)
            if best is None or rank < best[0]:
                best = (rank, row)
        if best and (best[0][1] <= 35.0 or best[1]['id'] == base_id):
            row = best[1]
            row['_claimed'] = True
            return row['id'], {'legacyId': row['id'], 'distance': round(best[0][1], 3)}
        return fallback, None

    def register_row(rec, row, geom, base_id):
        out_rows.append(row)
        base_rows[(row['k'], base_id)].append(row)
        if row['k'] == 'b':
            buildings[row['id']] = row
        elif row['k'] == 'p':
            parts[row['id']] = row
        geom_by_id[row['id']] = geom

    def names_and_type(rec, legacy):
        tags = rec['tags']
        canonical_name = tags.get('name') or tags.get('name:id') or tags.get('name:en') or ''
        legacy_name = (legacy or {}).get('n') or ''
        name = canonical_name or legacy_name
        bt = building_type(tags)
        typ = bt
        if bt == 'yes' and (legacy or {}).get('t'):
            typ = legacy['t']
        return bt, typ, name, 'canonical_osm' if canonical_name else 'legacy_compact' if legacy_name else 'missing'

    def emit_building_like(rec, runtime_kind):
        pieces = canonical_polygon_pieces(rec, stats, reject)
        if not pieces:
            reject(rec, 'clipped_or_quantized_empty', rec_evidence(rec))
            return []
        multi_outer = len({x[0] for x in pieces}) > 1
        multi_piece = len(pieces) > 1
        emitted = []
        legacy = legacy_by_kind_id.get((runtime_kind, rec['id'])) or legacy_by_kind_id.get(('b' if runtime_kind == 'p' else 'p', rec['id']))
        for outer_index, piece_index, geom in pieces:
            rings = runtime_rings(geom, stats, rec['id'])
            if rings is None:
                continue
            fallback = choose_piece_fallback(rec['id'], outer_index, piece_index, multi_outer, multi_piece)
            rid, compat = legacy_piece_claim(runtime_kind, rec['id'], geom, fallback)
            if rid != rec['id'] and compat:
                stats['legacy_piece_id_preserved'] += 1
            rid = claim_unique_id(rid, rec, runtime_kind)
            outer = rings[0]
            area = flat_ring_area(outer)
            bt, typ, name, _name_source = names_and_type(rec, legacy)
            h, hs, fl, lv, height_source = height_fields(rec, legacy, bt, area, stats)
            common = {
                'r': rings, 'h': h, 'id': rid, 'hs': hs, 'fl': fl,
                'heightSource': height_source,
            }
            mh = rec['attrs'].get('minHeight')
            if rec['attrs'].get('minLevel') is not None and not rec['attrs'].get('minHeightExact'):
                mh = float(rec['attrs'].get('minLevel') or 0) * fl
            if mh is None or not valid_height(mh + 0.1):
                mh = (legacy or {}).get('mh') or 0
            if mh and mh > 0.2:
                common['mh'] = round(float(mh), 1)
            else:
                common['mh'] = 0 if runtime_kind == 'p' else common.get('mh', 0)
            if lv:
                common['lv'] = lv
            if runtime_kind == 'b':
                row = {'k': 'b', 'st': 1, 'rf': 0, **common}
                if legacy:
                    copy_curated(row, legacy, ('st', 'rf', 'c', 'rc', 'dome', 'm', 'mon'))
                    row['h'], row['hs'], row['fl'] = h, hs, fl
                else:
                    st, rf = style_fields(bt, h, area, name)
                    row['st'], row['rf'] = st, rf
                if typ and typ != 'yes':
                    row['t'] = typ
                if name:
                    row['n'] = name
                if bt == 'mosque' or rec['tags'].get('roof:shape') == 'dome' or 'masjid' in (name or '').lower():
                    row.setdefault('dome', 1)
                if rec['tags'].get('building:colour') and 'c' not in row:
                    row['c'] = rec['tags']['building:colour']
                if rec['tags'].get('roof:colour') and 'rc' not in row:
                    row['rc'] = rec['tags']['roof:colour']
                if rec['tags'].get('building:material') == 'marble' and 'm' not in row:
                    row['m'] = 'marble'
            else:
                row = {'k': 'p', **common}
                if legacy:
                    copy_curated(row, legacy, ('c', 'rs', 'minaret'))
                if name:
                    row['n'] = name
            if row.get('mh') == 0 and runtime_kind == 'b':
                row.pop('mh', None)
            if rid != rec['id']:
                row['mp'] = rec['id']
            register_row(rec, row, geom, rec['id'])
            emitted.append(row)
        if not emitted:
            reject(rec, 'quantized_degenerate', rec_evidence(rec))
        return emitted

    # Canonical polygon topology first. All canonical building:part records stay parts; legacy duplicate
    # shell rows are collapsed instead of being allowed to redefine ontology.
    for rec in core_records:
        if rec['kind'] == 'building':
            rows = emit_building_like(rec, 'b')
            stats['building_rows_emitted'] += len(rows)
            if rows and ('b', rec['id']) in legacy_by_kind_id:
                stats['building_merged_legacy'] += 1
            elif rows:
                stats['building_canonical_only'] += 1
        elif rec['kind'] == 'part':
            rows = emit_building_like(rec, 'p')
            stats['part_rows_emitted'] += len(rows)
            legacy_kinds = [k for k in ('b', 'p') if (k, rec['id']) in legacy_by_kind_id]
            transition = {'id': rec['id'], 'canonicalKind': 'part', 'runtimeKind': 'p', 'legacyKinds': legacy_kinds}
            stats['transitions'].append(transition)
            if rows:
                classification_rows.append(transition)

    def resolve_output_base(kind, base_id):
        rows = base_rows.get((kind, base_id)) or []
        if not rows:
            return None
        return max(rows, key=lambda r: flat_ring_area(r['r'][0]) if r.get('r') else 0)

    # Explicit type=building relation topology.
    explicit_assignments = {}
    for group in canon.get('buildingGroups') or []:
        outline_base = (group.get('outline') or [None])[0]
        outline = resolve_output_base('b', outline_base) if outline_base else None
        if not outline:
            for part_id in group.get('parts') or []:
                if resolve_output_base('p', part_id):
                    warn({'id': part_id, 'kind': 'part'}, 'building_group_missing_outline', {'group': group.get('id'), 'outline': outline_base})
            continue
        outline['hp'] = 1
        outline['hpSource'] = 'type_building_relation'
        stats['buildingGroupOutlinesHp'] += 1
        for part_base in group.get('parts') or []:
            part = resolve_output_base('p', part_base)
            if part:
                part['pid'] = outline['id']
                part['pidSource'] = 'type_building_relation'
                explicit_assignments[part['id']] = outline['id']
                stats['buildingGroupPartsAssigned'] += 1

    # Exact geometric part ownership. Legacy pid is a hint only; self-references and dangling parents are rejected.
    parent_items = []
    for rid, row in buildings.items():
        geom = geom_by_id.get(rid) or record_geom(row)
        if geom is not None and not geom.is_empty:
            parent_items.append({'id': rid, 'row': row, 'geom': geom})
    tree = STRtree([x['geom'] for x in parent_items]) if parent_items else None
    assignments = {}
    assignment_evidence = {}
    if tree:
        for pid, part in parts.items():
            pg = geom_by_id.get(pid) or record_geom(part)
            if pg is None or pg.is_empty:
                reject({'id': pid, 'kind': 'part'}, 'part_invalid_runtime_geometry')
                continue
            if pid in explicit_assignments:
                assignments[pid] = explicit_assignments[pid]
                continue
            legacy_hint = None
            legacy_part = legacy_by_kind_id.get(('p', pid)) or legacy_by_kind_id.get(('p', base_osm_id(pid)))
            if legacy_part and legacy_part.get('pid') and legacy_part['pid'] != pid:
                hinted = resolve_output_base('b', legacy_part['pid'])
                if hinted and hinted['id'] in geom_by_id:
                    hg = geom_by_id[hinted['id']]
                    try:
                        inter = pg.intersection(hg).area
                        if inter / max(pg.area, 1e-9) >= 0.15:
                            legacy_hint = hinted
                    except Exception:
                        pass
                if legacy_hint is None:
                    target_kinds = canonical_kinds.get(base_osm_id(legacy_part.get('pid') or ''), set())
                    if 'part' in target_kinds and 'building' not in target_kinds:
                        stats['legacy_pid_hint_invalid_nonbuilding_target'] += 1
                    else:
                        warn({'id': pid, 'kind': 'part'}, 'legacy_pid_hint_rejected', {'legacyPid': legacy_part.get('pid')})
            if legacy_hint:
                part['pid'] = legacy_hint['id']
                part['pidSource'] = 'legacy_hint_geometry_validated'
                assignments[pid] = legacy_hint['id']
                assignment_evidence[pid] = {'parent': legacy_hint['id'], 'method': 'legacy_hint'}
                stats['parts_legacy_hint_assigned'] += 1
                continue
            best = None
            nearest = None
            for idx in tree.query(pg.buffer(30.0), predicate='intersects'):
                parent = parent_items[int(idx)]
                prow = parent['row']
                try:
                    dist = pg.distance(parent['geom'])
                except Exception:
                    continue
                if nearest is None or dist < nearest[0]:
                    nearest = (dist, parent)
                vertical_ok = vertical_overlap(part, prow)
                try:
                    inter = pg.intersection(parent['geom']).area
                except Exception:
                    continue
                coverage = inter / max(pg.area, 1e-9)
                if coverage < 0.35:
                    continue
                structurally_contained = coverage >= 0.8
                if not vertical_ok and not structurally_contained:
                    continue
                parent_coverage = inter / max(parent['geom'].area, 1e-9)
                score = (coverage, parent_coverage, inter)
                if best is None or score > best[0]:
                    best = (score, parent, inter)
            if best:
                part['pid'] = best[1]['id']
                vertical_ok = vertical_overlap(part, best[1]['row'])
                part['pidSource'] = 'exact_polygon_vertical_overlap' if vertical_ok else 'exact_polygon_containment_vertical_gap'
                assignments[pid] = best[1]['id']
                assignment_evidence[pid] = {'parent': best[1]['id'], 'coverage': round(best[0][0], 4), 'parentCoverage': round(best[0][1], 4), 'method': 'geometry', 'verticalOverlap': vertical_ok}
                stats['parts_geometrically_assigned'] += 1
            else:
                stats['orphan_parts_retained'] += 1
                warn({'id': pid, 'kind': 'part'}, 'orphan_part_retained', {
                    'reason': 'no sufficiently contained polygon parent',
                    'nearestParent': nearest[1]['id'] if nearest else None,
                    'nearestParentName': nearest[1]['row'].get('n') if nearest else None,
                    'nearestParentDistance': round(nearest[0], 3) if nearest else None,
                })

    parent_part_area = defaultdict(float)
    parent_part_count = Counter()
    for pid, parent_id in assignments.items():
        parent = buildings.get(parent_id)
        part = parts.get(pid)
        if not parent or not part:
            continue
        parent_part_count[parent_id] += 1
        pg = geom_by_id.get(pid)
        bg = geom_by_id.get(parent_id)
        if pg is not None and bg is not None and bg.area > 0:
            try:
                parent_part_area[parent_id] += pg.intersection(bg).area / bg.area
            except Exception:
                pass
    for parent_id, count in parent_part_count.items():
        parent = buildings[parent_id]
        legacy_hp = bool((legacy_by_kind_id.get(('b', parent_id)) or {}).get('hp'))
        ratio = parent_part_area.get(parent_id, 0.0)
        if parent.get('hp'):
            continue
        if ratio >= 0.72 or (legacy_hp and count > 0):
            parent['hp'] = 1
            parent['hpSource'] = 'part_coverage' if ratio >= 0.72 else 'legacy_hp_validated'
            stats['parts_cover_parent_hp'] += 1
    for rid, row in buildings.items():
        legacy_row = legacy_by_kind_id.get(('b', rid)) or legacy_by_kind_id.get(('b', base_osm_id(rid)))
        if legacy_row and legacy_row.get('hp') and not row.get('hp'):
            if row.get('mon'):
                row['hp'] = 1
                row['hpSource'] = 'legacy_monument_custom_geometry'
            else:
                warn({'id': rid, 'kind': 'building'}, 'legacy_hp_not_preserved', {'assignedParts': parent_part_count.get(rid, 0), 'partCoverage': round(parent_part_area.get(rid, 0.0), 4)})

    # Lines. Tunnels stay encoded as tunnels instead of being silently redrawn as surface/viaduct geometry.
    line_counts = Counter()
    for rec in core_records:
        kind = rec['kind']
        if kind not in ('road', 'rail', 'waterway'):
            continue
        lines = canonical_line_pieces(rec)
        if not lines:
            reject(rec, 'clipped_empty_line', rec_evidence(rec))
            continue
        emitted = 0
        for si, line in enumerate(lines):
            qline = clean_quant_line(line)
            if not qline:
                continue
            fallback = rec['id'] if si == 0 else f"{rec['id']}_seg{si}"
            midpoint_geom = Point(line.interpolate(0.5, normalized=True))
            rid, compat = legacy_piece_claim(LINE_KIND[kind], rec['id'], midpoint_geom, fallback)
            if rid != rec['id'] and compat:
                stats['legacy_line_piece_id_preserved'] += 1
            rid = claim_unique_id(rid, rec, kind)
            legacy_row = legacy_by_kind_id.get((LINE_KIND[kind], rec['id']))
            if kind == 'road':
                a = rec['attrs']
                if a.get('reverse'):
                    qline = reverse_flat_line(qline)
                row = {'k': 'r', 'c': a['class'], 'w': round(a.get('width') or 5.0, 1), 'ln': a.get('lanes') or 1, 'o': a.get('oneway') or 0, 'p': qline, 'id': rid}
                if rec['tags'].get('name') or rec['tags'].get('ref'):
                    row['n'] = rec['tags'].get('name') or rec['tags'].get('ref')
                layer = a.get('layer') or 0
                if a.get('bridge') or layer >= 1:
                    major_bridge = a['class'] in ('motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'busway')
                    row['y'] = 6.5 if major_bridge else 1.0
                    row['br'] = 1
                    if layer:
                        row['ly'] = layer
                elif a.get('tunnel') or (rec['tags'].get('tunnel') in ('yes', 'culvert', 'true')):
                    row['tn'] = 1
                    row['y'] = tunnel_depth(layer)
                    if layer:
                        row['ly'] = layer
                elif a.get('passage') or rec['tags'].get('tunnel') == 'building_passage':
                    row['psg'] = 1
                    # A building passage is a ground-level opening through a building, not a road underpass.
                if a.get('ramp'):
                    row['rp'] = 1
                for src, dst in (('turnLanes', 'tl'), ('turnLanesForward', 'tlF'), ('turnLanesBackward', 'tlB')):
                    if a.get(src):
                        row[dst] = a[src]
            elif kind == 'rail':
                row = {'k': 'l', 'p': qline, 'id': rid, 'y': rec['attrs'].get('y') or 0, 'rw': rec['attrs'].get('railway')}
                if rec['attrs'].get('tunnel'):
                    row['tn'] = 1
                if rec['attrs'].get('bridge'):
                    row['br'] = 1
                if rec['attrs'].get('layer'):
                    row['ly'] = rec['attrs']['layer']
                if rec['tags'].get('name'):
                    row['n'] = rec['tags']['name']
            else:
                row = {'k': 'w', 'w': round(rec['attrs'].get('width') or 4.5, 1), 'p': qline, 'id': rid, 't': rec['attrs'].get('waterway')}
                if rec['attrs'].get('tunnel'):
                    row['tn'] = 1
                    if rec['attrs'].get('layer'):
                        row['ly'] = rec['attrs']['layer']
                if rec['tags'].get('name'):
                    row['n'] = rec['tags']['name']
            if legacy_row:
                for key in ('rp', 'bk'):
                    if key in legacy_row and key not in row:
                        row[key] = copy.deepcopy(legacy_row[key])
            if rid != rec['id']:
                row['mp'] = rec['id']
            out_rows.append(row)
            base_rows[(row['k'], rec['id'])].append(row)
            emitted += 1
        if emitted:
            line_counts[kind] += emitted
        else:
            reject(rec, 'quantized_degenerate_line', rec_evidence(rec))

    # Surface areas. Landuse-only polygons are separately compiled into the semantic lu layer below.
    area_rows = []
    ecological_area_pieces = []
    for rec in core_records:
        if rec['kind'] not in ('area', 'fountainArea'):
            continue
        surface = rec['attrs'].get('surface') or ('wa' if rec['kind'] == 'fountainArea' else None)
        if not surface:
            stats['landuse_only_or_nonvisual_area_deferred'] += 1
            continue
        pieces = canonical_polygon_pieces(rec, stats, reject)
        if not pieces:
            reject(rec, 'clipped_or_quantized_empty_area', rec_evidence(rec))
            continue
        multi_outer = len({x[0] for x in pieces}) > 1
        multi_piece = len(pieces) > 1
        emitted = 0
        for outer_index, piece_index, geom in pieces:
            ecological_area_pieces.append({'id': rec['id'], 'surface': surface, 'geom': geom, 'outer': outer_index, 'piece': piece_index})
            rings = runtime_rings(geom, stats, rec['id'], outer_min_area=2.0, hole_min_area=0.5)
            if rings is None:
                continue
            fallback = choose_piece_fallback(rec['id'], outer_index, piece_index, multi_outer, multi_piece)
            rid, compat = legacy_piece_claim('a', rec['id'], geom, fallback)
            if rid != rec['id'] and compat:
                stats['legacy_area_piece_id_preserved'] += 1
            if rec['id'] in area_collision_ids:
                rid += '_surface'
                stats['area_collision_ids_namespaced'] += 1
            rid = claim_unique_id(rid, rec, 'area')
            row = {'k': 'a', 't': surface, 'r': rings, 'id': rid}
            legacy_row = legacy_by_kind_id.get(('a', rec['id']))
            nm = rec['tags'].get('name') or (legacy_row or {}).get('n')
            if nm:
                row['n'] = nm
            if rid != rec['id']:
                row['mp'] = rec['id']
            out_rows.append(row)
            area_rows.append(row)
            base_rows[('a', rec['id'])].append(row)
            emitted += 1
        if emitted:
            stats['areas_emitted'] += emitted
        else:
            reject(rec, 'quantized_degenerate_area', rec_evidence(rec))

    # Canonical singleton semantic layers. roof/hi are manual curated JakSim layers and are preserved unchanged.
    singletons = {k: copy.deepcopy(v) for k, v in manual_singletons.items()}
    tree_pts = singletons.setdefault('trees', {'k': 'trees', 'd': []})['d']
    tree_meta = singletons.setdefault('treeMeta', {'k': 'treeMeta', 'd': []})['d']
    sig = singletons.setdefault('sig', {'k': 'sig', 'd': []})['d']
    sigmeta = singletons.setdefault('sigMeta', {'k': 'sigMeta', 'd': []})['d']
    stop_signs = singletons.setdefault('stopSigns', {'k': 'stopSigns', 'd': []})['d']
    give_way = singletons.setdefault('giveWay', {'k': 'giveWay', 'd': []})['d']
    xw = singletons.setdefault('xw', {'k': 'xw', 'd': []})['d']
    xwmeta = singletons.setdefault('xwMeta', {'k': 'xwMeta', 'd': []})['d']
    stop = singletons.setdefault('stop', {'k': 'stop', 'd': []})['d']
    stopmeta = singletons.setdefault('stopMeta', {'k': 'stopMeta', 'd': []})['d']
    flag = singletons.setdefault('flag', {'k': 'flag', 'd': []})['d']
    fount = singletons.setdefault('fount', {'k': 'fount', 'n': [], 'p': []})
    fount.setdefault('n', [])
    fount.setdefault('p', [])
    bar = singletons.setdefault('bar', {'k': 'bar', 'd': []})['d']
    lu = singletons.setdefault('lu', {'k': 'lu', 'd': []})['d']
    platform = singletons.setdefault('platform', {'k': 'platform', 'd': []})['d']
    art = singletons.setdefault('art', {'k': 'art', 'd': []})['d']
    artmeta = singletons.setdefault('artMeta', {'k': 'artMeta', 'd': []})['d']
    poi = singletons.setdefault('poi', {'k': 'poi', 'd': []})['d']

    stop_seen = set()
    for rec in core_records:
        kind = rec['kind']
        if kind in ('crosswalk', 'barrier', 'platformLine'):
            lines = canonical_line_pieces(rec)
            if not lines:
                reject(rec, 'clipped_empty_singleton_line', rec_evidence(rec))
                continue
            for si, line in enumerate(lines):
                qline = clean_quant_line(line)
                if not qline:
                    continue
                rid = rec['id'] if si == 0 else f'{rec["id"]}_seg{si}'
                if kind == 'crosswalk':
                    xw.append(qline)
                    xwmeta.append({'id': rid, 'i': len(xw) - 1})
                    stats['crosswalks'] += 1
                elif kind == 'platformLine':
                    prow = {'id': rid, 'w': round(rec['attrs'].get('width') or 4.0, 2), 'p': qline}
                    for src, dst in (('railway', 'rw'), ('highway', 'hw'), ('ref', 'ref'), ('layer', 'ly')):
                        if rec['attrs'].get(src) not in (None, 0):
                            prow[dst] = rec['attrs'][src]
                    if rec['attrs'].get('covered'):
                        prow['cov'] = 1
                    if rec['attrs'].get('shelter'):
                        prow['sh'] = 1
                    if rec['attrs'].get('bridge'):
                        prow['br'] = 1
                    if rec['attrs'].get('tunnel'):
                        prow['tn'] = 1
                    if rec['tags'].get('name'):
                        prow['n'] = rec['tags']['name']
                    platform.append(prow)
                    stats['platformLines'] += 1
                else:
                    barrier_height = rec['attrs'].get('height')
                    if barrier_height is not None and not (0.2 <= barrier_height <= 8.0):
                        warn(rec, 'barrier_height_outlier_ignored', {'height': barrier_height})
                        barrier_height = None
                    bar.append({'k': rec['attrs'].get('barrier'), 'h': barrier_height, 'p': qline, 'id': rid})
                    stats['barriers'] += 1
            continue
        if kind == 'treeRow':
            pts = mm_line(rec['geom']['points'])
            emitted_trees = 0
            for a, b in zip(pts, pts[1:]):
                length = math.hypot(b[0] - a[0], b[1] - a[1])
                steps = max(1, int(length / 9.0))
                for k in range(steps):
                    u = k / max(1, steps)
                    x, z = a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u
                    idx = len(tree_pts) // 4
                    tree_pts.extend((q_val(x), q_val(z), (numeric_suffix_id(rec['id']) + k) % 4, 1))
                    tree_meta.append({'i': idx, 'id': rec['id'], 'src': 'treeRow'})
                    emitted_trees += 1
            stats['treeRowTrees'] += emitted_trees
            continue
        if rec['geom'].get('type') != 'point':
            continue
        x, z = rec['geom']['point'][0] / 1000.0, rec['geom']['point'][1] / 1000.0
        qx, qz = q_val(x), q_val(z)
        tags = rec['tags']
        if kind == 'tree':
            leaf = (tags.get('leaf_type') or '').lower()
            genus = (tags.get('genus') or tags.get('species') or '').lower()
            sp = 3 if ('palm' in leaf or 'palm' in genus or 'roystonea' in genus) else numeric_suffix_id(rec['id']) % 3
            idx = len(tree_pts) // 4
            tree_pts.extend((qx, qz, sp, 0))
            tree_meta.append({'i': idx, 'id': rec['id'], 'src': 'osmTree'})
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
            stats['stopSigns'] += 1
        elif kind == 'giveWay':
            give_way.append({'id': rec['id'], 'qx': qx, 'qz': qz, 'dir': rec['attrs'].get('direction') or ''})
            stats['giveWay'] += 1
        elif kind == 'transitStop':
            nm = tags.get('name') or ''
            key = (round(qx), round(qz), nm)
            if (nm or tags.get('highway') == 'bus_stop') and key not in stop_seen:
                stop.append([qx, qz, nm])
                stopmeta.append({'id': rec['id'], 'i': len(stop) - 1})
                stop_seen.add(key)
                stats['transitStops'] += 1
        elif kind == 'fountain':
            fount['n'].append([qx, qz, tags.get('name') or ''])
            stats['fountainNodes'] += 1
        elif kind == 'artwork' and tags.get('name'):
            art.append([qx, qz, tags['name'], tags.get('historic') or 'artwork'])
            artmeta.append({'id': rec['id'], 'i': len(art) - 1})
            stats['artwork'] += 1
        elif kind == 'flagpole':
            flag.extend((qx, qz))
            stats['flagpoles'] += 1
        elif kind == 'poi':
            cat = tags.get('amenity') or tags.get('shop') or tags.get('office') or tags.get('tourism') or tags.get('craft') or tags.get('healthcare')
            brand = tags.get('brand') or ''
            operator = tags.get('operator') or ''
            name = tags.get('name') or ''
            if cat or brand or operator or name:
                row = {'id': rec['id'], 'qx': qx, 'qz': qz}
                if name:
                    row['n'] = name
                if cat:
                    row['cat'] = cat
                if brand:
                    row['br'] = brand
                if operator:
                    row['op'] = operator
                poi.append(row)
                stats['poi'] += 1

    # Fountain polygons are both water surfaces (a/wa) and hydraulic emitter geometry (fount.p).
    for rec in core_records:
        if rec['kind'] != 'fountainArea':
            continue
        pieces = canonical_polygon_pieces(rec, stats, reject)
        multi_outer = len({x[0] for x in pieces}) > 1
        multi_piece = len(pieces) > 1
        for outer_index, piece_index, geom in pieces:
            rings = runtime_rings(geom, stats, rec['id'], outer_min_area=1.0, hole_min_area=0.5)
            if not rings:
                continue
            rid = choose_piece_fallback(rec['id'], outer_index, piece_index, multi_outer, multi_piece)
            row = {'r': rings[0], 'n': rec['tags'].get('name'), 'id': rid}
            if len(rings) > 1:
                row['holes'] = rings[1:]
            fount['p'].append(row)
            stats['fountainAreas'] += 1

    # Ecological fill is an overlay problem, not one independent grid per polygon. Dense forest wins over park;
    # mapped lawns, pitches, plazas, parking, water and platforms suppress park seeding; exact duplicates and
    # cross-surface near-duplicates are removed on one deterministic global lattice.
    fill_priority = {'fo': 100, 'pk': 50}
    hard_suppress = {'wa', 'pi', 'pl', 'pv', 'rg', 'pa', 'pf'}
    soft_suppress = {'gr', 'gd'}
    fill_entries = [e for e in ecological_area_pieces if e['surface'] in fill_priority and e['geom'].area >= 600]
    if fill_entries:
        surface_tree = STRtree([e['geom'] for e in ecological_area_pieces])
        surface_prepared = [prep(e['geom']) for e in ecological_area_pieces]
        accepted_fill_keys = set()
        accepted_fill_spatial = defaultdict(list)
        tree_fill_surface_counts = Counter()

        def near_fill_tree(x, z):
            gx, gz = int(x // 10.0), int(z // 10.0)
            for dx in (-1, 0, 1):
                for dz in (-1, 0, 1):
                    for ax, az in accepted_fill_spatial[(gx + dx, gz + dz)]:
                        if (ax - x) * (ax - x) + (az - z) * (az - z) < 100.0:
                            return True
            return False

        fill_entries.sort(key=lambda e: (-fill_priority[e['surface']], e['id'], e['outer'], e['piece']))
        for entry in fill_entries:
            surface = entry['surface']
            priority = fill_priority[surface]
            step = 15.0 if surface == 'fo' else 18.0
            geom = entry['geom']
            minx, minz, maxx, maxz = geom.bounds
            x_start = math.ceil((minx + 4.0) / step) * step
            z_start = math.ceil((minz + 4.0) / step) * step
            z = z_start
            while z < maxz - 4.0:
                x = x_start
                while x < maxx - 4.0:
                    point = Point(x, z)
                    if geom.covers(point):
                        skip = None
                        for idx in surface_tree.query(point):
                            other = ecological_area_pieces[int(idx)]
                            if other is entry or not surface_prepared[int(idx)].covers(point):
                                continue
                            ot = other['surface']
                            if ot in hard_suppress or (ot in soft_suppress and priority < 100):
                                skip = 'tree_fill_suppress_' + ot
                                break
                            if fill_priority.get(ot, 0) > priority:
                                skip = 'tree_fill_higher_' + ot
                                break
                        key = (round(x * 2), round(z * 2))
                        if skip:
                            stats[skip] += 1
                        elif key in accepted_fill_keys:
                            stats['tree_fill_exact_duplicate'] += 1
                        elif near_fill_tree(x, z):
                            stats['tree_fill_min_spacing'] += 1
                        else:
                            tree_pts.extend((q_val(x), q_val(z), int(abs(x * 3 + z * 5)) % 4, 2))
                            accepted_fill_keys.add(key)
                            accepted_fill_spatial[(int(x // 10.0), int(z // 10.0))].append((x, z))
                            stats['forestSeedTrees'] += 1
                            stats['parkSeedTrees' if surface == 'pk' else 'forestSeedTreesStrict'] += 1
                            tree_fill_surface_counts[entry['id']] += 1
                    x += step
                z += step
        stats['treeFillAccepted'] = len(accepted_fill_keys)
        stats['treeFillSurfaceCounts'] = dict(tree_fill_surface_counts)

    # Landuse tint layer, preserving holes in a backward-compatible extension field.
    for rec in core_records:
        if rec['kind'] != 'area' or not rec['attrs'].get('landuse'):
            continue
        pieces = canonical_polygon_pieces(rec, stats, reject)
        multi_outer = len({x[0] for x in pieces}) > 1
        multi_piece = len(pieces) > 1
        for outer_index, piece_index, geom in pieces:
            if geom.area < 400:
                stats['landuse_below_area_threshold'] += 1
                continue
            rings = runtime_rings(geom, stats, rec['id'], outer_min_area=2.0, hole_min_area=0.5)
            if not rings:
                continue
            rid = choose_piece_fallback(rec['id'], outer_index, piece_index, multi_outer, multi_piece)
            row = {'t': rec['attrs']['landuse'], 'r': rings[0], 'id': rid}
            if len(rings) > 1:
                row['holes'] = rings[1:]
            if rec['tags'].get('name'):
                row['n'] = rec['tags']['name']
            lu.append(row)
            stats['landuse'] += 1

    # Turn restrictions are network semantics; retain restrictions touching canonical roads in core.
    tr_src = next((r for r in canon.get('records', []) if r.get('kind') == 'turnRestrictions'), None)
    if tr_src:
        canonical_road_ids = {r['id'] for r in core_records if r['kind'] == 'road'}
        items = [x for x in tr_src.get('items', []) if x.get('from') in canonical_road_ids or x.get('to') in canonical_road_ids]
        if items:
            cur = singletons.setdefault('turnRest', {'k': 'turnRest', 'd': []})
            cur['d'].extend({k: x.get(k) for k in ('id', 'from', 'via', 'to', 'kind')} for x in items)
            stats['turnRestrictions'] = len(items)

    # Strip temporary claim markers without mutating the source legacy artifact in memory usefully.
    for row in legacy_rows:
        row.pop('_claimed', None)

    # Legacy fate accounting. Exact output IDs are not enough: kind transitions must remain visible.
    out_primary = [r for r in out_rows if r.get('k') in primary]
    out_by_kind_id = {(r['k'], r['id']): r for r in out_primary}
    out_ids_by_kind = defaultdict(set)
    for r in out_primary:
        out_ids_by_kind[r['k']].add(r['id'])
        out_ids_by_kind[r['k']].add(base_osm_id(r['id']))
    legacy_fates = Counter()
    legacy_counts = Counter()
    for row in legacy_rows:
        k = row.get('k')
        if k not in primary or not row.get('id'):
            continue
        legacy_counts[k] += 1
        rid = row['id']
        base = base_osm_id(rid)
        expected = EXPECTED_CANON_KIND[k]
        canonical_here = canonical_kinds.get(base, set())
        exact_same = (k, rid) in out_by_kind_id
        exact_any = any((kk, rid) in out_by_kind_id for kk in ('b', 'p', 'r', 'l', 'w', 'a'))
        if exact_same:
            fate = 'retained_exact_runtime_kind'
        elif exact_any:
            fate = 'runtime_kind_transition'
        elif expected in canonical_here or base in out_ids_by_kind.get(k, set()):
            fate = 'geometry_replaced_or_segmented'
        elif canonical_here:
            fate = 'canonical_semantic_kind_transition'
        else:
            fate = 'dropped_source_absent_from_canonical_pbf'
        legacy_fates[fate] += 1
        if fate != 'retained_exact_runtime_kind':
            legacy_fate_rows.append({
                'id': rid, 'kind': k, 'baseId': base, 'fate': fate,
                'canonicalKinds': sorted(canonical_here), 'name': row.get('n'), 'class': row.get('c') or row.get('t'),
            })

    # Compact output: manual singletons plus canonical singleton replacements. No stale derived singleton is carried forward.
    singleton_rows = [singletons[k] for k in SINGLETON_ORDER if k in singletons]
    meta = copy.deepcopy(legacy[0])
    meta['ts'] = str(canon.get('sourceTimestampMax') or meta.get('ts', '')).replace(' ', 'T').replace('+00:00', 'Z')
    meta['src'] = 'OpenStreetMap contributors, ODbL; canonical osmium/PBF core geometry merged with curated JakSim runtime attributes.'
    meta['schema'] = 'jaksim-compact-canonical-v2'
    meta['canonical'] = {
        'source': CANON, 'legacy': SOURCE, 'inputSHA256': input_sha.hexdigest(),
        'migration': 'canonical-core-v2', 'records': len(core_records),
        'singletonPolicy': 'canonical OSM-derived singletons; only manual roof/hi layers preserved from legacy',
    }
    output = [meta] + out_rows + singleton_rows

    duplicate_ids = [rid for rid, count in Counter(row.get('id') for row in out_primary if row.get('id')).items() if count > 1]
    stats['duplicate_output_ids'] = len(duplicate_ids)
    if duplicate_ids:
        for rid in duplicate_ids[:100]:
            reject({'id': rid, 'kind': 'output'}, 'duplicate_output_id')
        write_gz(AUDIT, {'meta': {'inputSHA256': input_sha.hexdigest(), 'duplicateIds': duplicate_ids}, 'rejections': rejections, 'warnings': warnings})
        raise RuntimeError('duplicate output ids: ' + ','.join(duplicate_ids[:20]))

    singleton_counts = {}
    for row in singleton_rows:
        k = row['k']
        if k == 'trees':
            singleton_counts[k] = len(row['d']) // 4
        elif k in ('sig', 'flag'):
            singleton_counts[k] = len(row['d']) // 2
        elif k == 'fount':
            singleton_counts[k] = {'n': len(row.get('n', [])), 'p': len(row.get('p', []))}
        elif k == 'roof':
            singleton_counts[k] = len(row.get('d', [])) // 5
        elif k == 'hi':
            singleton_counts[k] = len(row.get('r', []))
        elif k in ('xw',):
            singleton_counts[k] = len(row.get('d', []))
        else:
            singleton_counts[k] = len(row.get('d', row.get('p', []))) if isinstance(row.get('d', row.get('p', [])), list) else 1

    height_evidence = Counter(row.get('heightSource', 'missing') for row in out_rows if row.get('k') in ('b', 'p'))
    ownership = {
        'explicitAssignments': len(explicit_assignments),
        'allAssignments': len(assignments),
        'orphanPartsRetained': stats['orphan_parts_retained'],
        'buildingGroupOutlinesHp': stats['buildingGroupOutlinesHp'],
        'partsCoverParentHp': stats['parts_cover_parent_hp'],
        'evidence': assignment_evidence,
    }
    stats_clean = {k: v for k, v in stats.items() if k not in ('hole_losses', 'transitions', 'clipEvidence')}
    audit = {
        'meta': {
            'inputSHA256': input_sha.hexdigest(), 'source': SOURCE, 'canonical': CANON, 'output': OUT,
            'migration': 'canonical-core-v2',
            'counts': {k: v for k, v in stats_clean.items() if k != 'treeFillSurfaceCounts'},
            'treeFill': {
                'policy': 'overlap-aware global lattice: forest priority 100 at 15 m, park priority 50 at 18 m; water/pitch/playground/pedestrian/recreation/parking/platform hard surfaces suppress all fill, grass/garden suppress park fill; exact and <10 m cross-surface duplicates removed',
                'accepted': stats.get('treeFillAccepted', 0),
                'surfaceCounts': stats.get('treeFillSurfaceCounts', {}),
            },
            'heightEvidence': dict(height_evidence),
            'lineCounts': dict(line_counts),
            'outputCounts': dict(Counter(row.get('k') for row in output[1:])),
            'legacyCounts': dict(legacy_counts),
            'canonicalCounts': dict(canonical_counts),
            'singletonCounts': singleton_counts,
            'legacyFates': dict(legacy_fates),
            'ownership': ownership,
            'classificationTransitions': classification_rows,
            'multiKindCollisionIds': sorted(area_collision_ids),
            'canonicalOnlyBuildings': stats['building_canonical_only'],
        },
        'rejections': rejections,
        'warnings': warnings,
        'holeLosses': stats['hole_losses'],
        'legacyFateRows': legacy_fate_rows,
    }
    write_gz(OUT, output)
    write_gz(AUDIT, audit)
    print(json.dumps({
        'out': OUT, 'audit': AUDIT, 'outputCounts': audit['meta']['outputCounts'],
        'heightEvidence': audit['meta']['heightEvidence'], 'rejections': len(rejections),
        'warnings': len(warnings), 'legacyFates': audit['meta']['legacyFates'],
        'singletonCounts': singleton_counts, 'duplicateIds': len(duplicate_ids), 'bytes': os.path.getsize(OUT),
    }, indent=2))


if __name__ == '__main__':
    main()
