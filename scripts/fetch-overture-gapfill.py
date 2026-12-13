#!/usr/bin/env python3
"""Overture Maps building gap-fill extraction for JakSim.

Canonical OSM PBF (`public/data/osm-fusion.json.gz`) is the authoritative topology.
Overture is only a gap-fill source: every candidate is clipped geometrically, checked
against OSM polygon footprints with elevation awareness, contextual bespoke ownership,
ground transport/water clearances, and duplicate ML detections. Accepted and rejected
candidates both carry stable provenance.
"""
import gzip
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import time
from collections import Counter, defaultdict

import duckdb
from shapely import from_wkb, set_precision
from shapely.affinity import affine_transform
from shapely.geometry import LineString, MultiPolygon, Polygon, box
from shapely.geometry.polygon import orient as orient_polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely.validation import make_valid

LON0, LAT0, KX, KZ, QD = 106.82752125, -6.1836195, 110672.31793973382, 110574.0, 0.5
OVERTURE_RELEASE = os.environ.get('OVERTURE_RELEASE', '2026-11-18.0')
CANON_PATH = os.environ.get('CANON_PATH', 'public/data/osm-fusion.json.gz')
OUT_PATH = os.environ.get('GAPFILL_OUT', 'public/data/overture-gapfill.json.gz')
CACHE_DIR = '.cache/overture'
OSM_ID_RE = re.compile(r'^(?:way/|w)(\d+)$|^(?:relation/|r)(\d+)$')

CLASS_TO_JAKSIM_TYPE = {
    'residential': 'house', 'house': 'house', 'detached': 'house', 'semidetached_house': 'house',
    'terrace': 'house', 'apartments': 'apartments', 'dormitory': 'apartments', 'hotel': 'hotel',
    'commercial': 'commercial', 'retail': 'retail', 'supermarket': 'retail', 'kiosk': 'retail',
    'office': 'office', 'industrial': 'industrial', 'warehouse': 'industrial', 'manufacture': 'industrial',
    'school': 'school', 'university': 'university', 'college': 'university', 'kindergarten': 'school',
    'hospital': 'hospital', 'clinic': 'clinic', 'mosque': 'mosque', 'church': 'church',
    'temple': 'temple', 'religious': 'mosque', 'civic': 'public', 'public': 'public',
    'government': 'government', 'parking': 'parking', 'train_station': 'train_station',
    'transportation': 'transportation',
}
CARRIAGEWAY = {'motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'busway'}


def load_gz(path):
    with gzip.open(path, 'rt', encoding='utf-8') as f:
        return json.load(f)


def write_gz(path, payload):
    tmp = path + '.tmp'
    with gzip.open(tmp, 'wt', encoding='utf-8', compresslevel=6) as f:
        json.dump(payload, f, separators=(',', ':'), ensure_ascii=False)
    os.replace(tmp, path)


def mm_line(flat):
    return [(flat[i] / 1000.0, flat[i + 1] / 1000.0) for i in range(0, len(flat), 2)]


def q(v):
    return int(round(v / QD))


def ring_area_m(ring):
    return sum(x * z2 - x2 * z for (x, z), (x2, z2) in zip(ring, ring[1:] + ring[:1])) / 2.0


def flat_quant_ring(coords):
    out = []
    for x, z in coords:
        qx, qz = q(x), q(z)
        if not out or out[-2] != qx or out[-1] != qz:
            out.extend((qx, qz))
    if len(out) >= 4 and out[0] == out[-2] and out[1] == out[-1]:
        out.pop(); out.pop()
    return out if len(out) >= 6 else None


def polygon_to_runtime(poly):
    poly = orient_polygon(poly, sign=1.0)
    outer = flat_quant_ring(list(poly.exterior.coords)[:-1])
    if outer is None:
        return None
    rings = [outer]
    for interior in poly.interiors:
        hole = flat_quant_ring(list(interior.coords)[:-1])
        if hole is not None:
            rings.append(hole)
    pts = [(outer[i] * QD, outer[i + 1] * QD) for i in range(0, len(outer), 2)]
    if abs(ring_area_m(pts)) < 8.0:
        return None
    return rings


def quantized_polygon_pieces(poly):
    try:
        geom = set_precision(poly, QD, mode='valid_output')
    except Exception:
        return []
    if geom.is_empty:
        return []
    return extract_polygons(geom)


def exterior_dimensions(poly):
    coords = list(poly.exterior.coords)
    perim = 0.0
    for i in range(len(coords) - 1):
        perim += math.dist(coords[i], coords[i + 1])
    area = abs(Polygon(coords).area)
    eff_w = (2.0 * area / perim) if perim > 0 else 0.0
    eff_l = max(0.0, perim * 0.5 - eff_w)
    return area, perim, eff_w, eff_l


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


def quantized_line(geom):
    pts = []
    for x, z in geom.coords:
        qx, qz = round(x / QD) * QD, round(z / QD) * QD
        if not pts or pts[-1] != (qx, qz):
            pts.append((qx, qz))
    return LineString(pts) if len(pts) >= 2 else None


def quantized_area_union(geom):
    pieces = []
    for piece in extract_polygons(geom):
        pieces.extend(quantized_polygon_pieces(piece))
    return unary_union(pieces) if pieces else None


def canon_polygon(rec):
    parts = []
    for part in rec['geom'].get('rings') or []:
        try:
            p = Polygon(mm_line(part[0]), [mm_line(x) for x in part[1:]])
            if not p.is_valid:
                p = make_valid(p)
            parts.extend(extract_polygons(p))
        except Exception:
            continue
    return quantized_area_union(unary_union(parts)) if parts else None


def canon_line(rec):
    pts = mm_line(rec['geom'].get('points') or [])
    if len(pts) < 2:
        return None
    return quantized_line(LineString(pts))


def normalize_osm_source_id(sources):
    if not sources:
        return None
    for src in sources:
        if not isinstance(src, dict) or str(src.get('dataset') or '') != 'OpenStreetMap':
            continue
        rid = str(src.get('record_id') or '').split('@', 1)[0]
        m = OSM_ID_RE.match(rid)
        if m:
            return ('w' + m.group(1)) if m.group(1) else ('r' + m.group(2))
    return None


def primary_source(sources):
    if not sources:
        return 'unknown'
    ds = str((sources[0] or {}).get('dataset') or '').lower()
    if 'openstreetmap' in ds:
        return 'osm'
    if 'microsoft' in ds:
        return 'ms'
    if 'google' in ds or 'open buildings' in ds:
        return 'gob'
    return ds.split()[0] if ds else 'unknown'


def source_confidence(sources):
    if not sources or not isinstance(sources[0], dict):
        return None
    value = sources[0].get('confidence')
    try:
        return round(float(value), 4) if value is not None else None
    except Exception:
        return None


def det_hash01(text):
    h = hashlib.sha1(text.encode('utf-8')).digest()
    return int.from_bytes(h[:4], 'big') / 4294967296.0


def stable_ov_id(overture_id, piece_index=0):
    key = str(overture_id) if not piece_index else f'{overture_id}:{piece_index}'
    return 'ov_' + hashlib.sha1(key.encode('utf-8')).hexdigest()[:10]


def bbox_contains(bb, x, z):
    return bb[0] <= x <= bb[1] and bb[2] <= z <= bb[3]


def export_bespoke_ids():
    script = "import {buildOwnershipIndex} from './scripts/lib/ownership-index.mjs'; console.log(JSON.stringify([...buildOwnershipIndex().own.keys()]))"
    try:
        out = subprocess.check_output(['node', '--input-type=module', '-e', script], text=True, timeout=30)
        return set(json.loads(out))
    except Exception as exc:
        print(f'[fetch-gapfill] ownership export failed, continuing with explicit compound exclusions only: {exc}', flush=True)
        return set()


def query_rows(cache_path, lon_min, lon_max, lat_min, lat_max):
    os.makedirs(CACHE_DIR, exist_ok=True)
    select_sql = f"""
        SELECT id, names.primary AS bname, height, num_floors, subtype, class, roof_shape, sources, ST_AsWKB(geometry) AS wkb
        FROM read_parquet('s3://overturemaps-us-west-2/release/{OVERTURE_RELEASE}/theme=buildings/type=building/*', hive_partitioning=1)
        WHERE bbox.xmin <= {lon_max} AND bbox.xmax >= {lon_min}
          AND bbox.ymin <= {lat_max} AND bbox.ymax >= {lat_min}
    """
    if not os.path.exists(cache_path):
        t0 = time.time()
        print(f'[fetch-gapfill] caching raw Overture {OVERTURE_RELEASE} bbox extract to {cache_path}...', flush=True)
        con = duckdb.connect()
        con.execute("INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
        tmp = cache_path + '.tmp.parquet'
        con.execute(f"COPY ({select_sql}) TO '{tmp}' (FORMAT PARQUET, COMPRESSION ZSTD)")
        os.replace(tmp, cache_path)
        print(f'[fetch-gapfill] raw cache written in {time.time() - t0:.1f}s', flush=True)
    con = duckdb.connect()
    con.execute('INSTALL spatial; LOAD spatial;')
    return con.execute(f"SELECT * FROM read_parquet('{cache_path}')").fetchall()


def main():
    force = '--force' in sys.argv or os.environ.get('FORCE') == '1'
    t0 = time.time()
    if not os.path.exists(CANON_PATH):
        raise SystemExit(f'missing canonical OSM fusion {CANON_PATH}; run scripts/fuse-osm-pbf.py first')
    canon = load_gz(CANON_PATH)
    core = [float(v) for v in canon['core']]
    core_box = box(*core)
    def file_sha256(path):
        h = hashlib.sha256()
        with open(path, 'rb') as f:
            h.update(f.read())
        return h.hexdigest()
    canonical_sha = file_sha256(CANON_PATH)
    fetcher_sha = file_sha256(__file__)
    fingerprint = hashlib.sha256()
    fingerprint.update(canonical_sha.encode())
    fingerprint.update(fetcher_sha.encode())
    fingerprint.update(OVERTURE_RELEASE.encode())
    input_sha = fingerprint.hexdigest()
    if not force and os.path.exists(OUT_PATH):
        try:
            prev = load_gz(OUT_PATH)
            if prev.get('meta', {}).get('inputSHA256') == input_sha and prev.get('meta', {}).get('added', 0) >= 1000:
                print(f"[fetch-gapfill] Cached {OUT_PATH} is up-to-date (added={prev['meta']['added']}), skipping.")
                return
        except Exception:
            pass

    buildings = []
    parts = []
    road_items = []
    rail_items = []
    water_lines = []
    water_polys = []
    canonical_ids = set()
    canonical_core_by_id = {rec['id']: rec for rec in canon['records'] if rec.get('zoneFlags', {}).get('core')}
    park = canonical_core_by_id.get('w628537709')
    monas = canon_polygon(park) if park and park['kind'] == 'area' else None
    if monas is None or monas.is_empty:
        raise ValueError('Missing canonical Taman Monas boundary w628537709')
    waterway_tunnel_ids = sorted(rec['id'] for rec in canon['records'] if rec['kind'] == 'waterway' and rec.get('zoneFlags', {}).get('core') and rec['attrs'].get('tunnel'))
    for rec in canon['records']:
        if not rec.get('zoneFlags', {}).get('core'):
            continue
        kind = rec['kind']
        if kind in ('building', 'part'):
            geom = canon_polygon(rec)
            if geom is None or geom.is_empty:
                continue
            canonical_ids.add(rec['id'])
            min_h = float(rec['attrs'].get('minHeight') or 0.0)
            height = rec['attrs'].get('height')
            levels = rec['attrs'].get('levels')
            min_level = rec['attrs'].get('minLevel')
            level_count = float(levels) if levels else 0.0
            conflict = bool(levels and min_level is not None and level_count <= float(min_level) and min_h > 0)
            inferred_top = (min_h + level_count * 3.5) if conflict else (level_count * 3.5)
            top = float(height) if height else (inferred_top if levels else 12.0)
            item = {'id': rec['id'], 'kind': kind, 'geom': geom, 'minH': min_h, 'top': max(top, min_h + 1.0)}
            (buildings if kind == 'building' else parts).append(item)
        elif kind == 'road':
            geom = canon_line(rec)
            a = rec['attrs']
            if geom is not None and a.get('class') in CARRIAGEWAY and not a.get('tunnel') and not a.get('bridge') and (a.get('layer') or 0) <= 0:
                road_items.append({'id': rec['id'], 'geom': geom, 'halfW': max(2.0, (a.get('width') or 5.0) * 0.5), 'major': a.get('class') in ('motorway', 'motorway_link', 'trunk', 'trunk_link', 'primary', 'primary_link', 'busway')})
        elif kind == 'rail':
            geom = canon_line(rec)
            a = rec['attrs']
            if geom is not None and not a.get('tunnel') and (a.get('y') or 0) <= 3.5:
                rail_items.append({'id': rec['id'], 'geom': geom})
        elif kind == 'waterway':
            geom = canon_line(rec)
            a = rec['attrs']
            if geom is not None and not a.get('tunnel') and (a.get('width') or 0) >= 2.0:
                water_lines.append({'id': rec['id'], 'geom': geom, 'halfW': (a.get('width') or 4.5) * 0.5 + 1.5})
        elif kind in ('area', 'fountainArea') and rec['attrs'].get('surface') == 'wa':
            geom = canon_polygon(rec)
            if geom is not None and not geom.is_empty:
                water_polys.append({'id': rec['id'], 'geom': geom})

    blockers = buildings + parts
    blocker_tree = STRtree([x['geom'] for x in blockers]) if blockers else None
    road_tree = STRtree([x['geom'] for x in road_items]) if road_items else None
    rail_tree = STRtree([x['geom'] for x in rail_items]) if rail_items else None
    water_line_tree = STRtree([x['geom'] for x in water_lines]) if water_lines else None
    water_poly_tree = STRtree([x['geom'] for x in water_polys]) if water_polys else None
    bespoke_ids = export_bespoke_ids()

    lon_min = round(LON0 + (core[0] + 10.0) / KX, 6)
    lon_max = round(LON0 + (core[2] - 10.0) / KX, 6)
    lat_min = round(LAT0 - (core[3] - 10.0) / KZ, 6)
    lat_max = round(LAT0 - (core[1] + 10.0) / KZ, 6)
    cache_key = hashlib.sha1(f'{OVERTURE_RELEASE}:{lon_min},{lon_max},{lat_min},{lat_max}:wkb'.encode()).hexdigest()[:16]
    rows = query_rows(os.path.join(CACHE_DIR, f'buildings-{cache_key}.parquet'), lon_min, lon_max, lat_min, lat_max)
    print(f'[fetch-gapfill] canonical blockers={len(blockers)} roads={len(road_items)} rails={len(rail_items)} water={len(water_lines)+len(water_polys)}; overture rows={len(rows)}', flush=True)

    candidates = []
    rejections = []
    stats = Counter()
    geom_stats = Counter()
    for ov_id, bname, bh, bfl, bsub, bcls, rshape, sources, wkb in rows:
        if not wkb:
            stats['empty_source_geometry'] += 1
            continue
        try:
            geom_ll = from_wkb(bytes(wkb))
        except Exception:
            stats['unparseable_source_geometry'] += 1
            continue
        if geom_ll.is_empty:
            stats['empty_source_geometry'] += 1
            continue
        geom_stats[f'input_{geom_ll.geom_type}'] += 1
        geom = affine_transform(geom_ll, [KX, 0, 0, -KZ, -LON0 * KX, LAT0 * KZ])
        if not geom.is_valid:
            geom_stats['invalid_repaired'] += 1
            geom = make_valid(geom)
        clipped = geom.intersection(core_box)
        raw_pieces = extract_polygons(clipped)
        pieces = []
        for piece in raw_pieces:
            pieces.extend(quantized_polygon_pieces(piece))
        if not pieces:
            centroid = clipped.centroid if not clipped.is_empty else geom.centroid
            rejections.append({'id': stable_ov_id(ov_id), 'ovId': ov_id, 'reason': 'outside_or_clipped_empty', 'x': round(centroid.x, 2), 'z': round(centroid.y, 2)})
            stats['outside_or_clipped_empty'] += 1
            continue
        geom_stats['quantized_piece_delta'] += len(pieces) - len(raw_pieces)
        geom_stats['multipolygon_input'] += 1 if geom.geom_type == 'MultiPolygon' else 0
        geom_stats['holes_input'] += sum(len(p.interiors) for p in extract_polygons(geom))
        candidates.append({
            'ovId': str(ov_id), 'name': str(bname).strip() if bname else '', 'heightRaw': bh,
            'floorsRaw': bfl, 'subtype': bsub, 'class': bcls, 'roofShape': rshape,
            'sources': sources, 'source': primary_source(sources), 'osmSourceId': normalize_osm_source_id(sources),
            'sourceConfidence': source_confidence(sources),
            'pieces': pieces, 'area': sum(p.area for p in pieces),
        })

    # Larger and higher-confidence footprints win duplicate detection; OSM-sourced geometry wins ties.
    src_rank = {'osm': 0, 'ms': 1, 'gob': 2, 'unknown': 3}
    candidates.sort(key=lambda c: (src_rank.get(c['source'], 3), -c['area'], c['ovId']))
    accepted_candidates = []
    accepted_grid = defaultdict(list)

    # Curated contextual exclusions outrank infrastructure heuristics: they explain why a detection is impossible inside a bespoke compound.
    compound_exclusions = [
        ('untar_gate', [-4301, -4297, -1602, -1598]), ('trisakti_gate', [-4310, -4306, -1662, -1659]),
        ('prasasti_south_annex', [-893, -883, -1214, -1204]), ('prasasti_hearse', [-884, -876, -1271, -1262]),
        ('pam_east_basins', [-1620, -1550, 1878, 1934]), ('pam_ipa_basins', [-2642, -2464, 1888, 1982]),
        ('bsi_forecourt', [-406, -364, -314, -293]), ('central_park_superblock', [-4275, -3930, -1040, -590]),
        ('istana_superblock', [-640, -245, -1775, -1385]), ('juanda_station', [310, 338, -1935, -1845]),
        ('komdigi_forecourt', [-565, -534, -982, -906]), ('tanah_abang_station', [-1902, -1737, -171, 72]),
        ('rri_forecourt', [-560, -552, -1153, -1146]), ('komdigi_inner_court', [-630, -618, -955, -943]),
        ('komdigi_south_court', [-646, -634, -927, -915]), ('komdigi_bus_lot', [-714, -706, -961, -953]),
    ]

    def grid_keys_for_geom(geom, cell=100.0):
        minx, minz, maxx, maxz = geom.bounds
        for gx in range(int(math.floor(minx / cell)), int(math.floor(maxx / cell)) + 1):
            for gz in range(int(math.floor(minz / cell)), int(math.floor(maxz / cell)) + 1):
                yield (gx, gz)

    def add_rejection(cand, reason, evidence=None):
        stats[reason] += 1
        centroid = cand['geom'].centroid if cand.get('geom') is not None else unary_union(cand['pieces']).centroid
        rejections.append({
            'id': stable_ov_id(cand['ovId']), 'ovId': cand['ovId'], 'reason': reason, 'evidence': evidence,
            'source': cand['source'], 'osmSourceId': cand.get('osmSourceId'), 'sourceConfidence': cand.get('sourceConfidence'),
            'x': round(centroid.x, 2), 'z': round(centroid.y, 2), 'area': round(cand['area'], 2),
        })

    for cand in candidates:
        geom = unary_union(cand['pieces'])
        if cand['osmSourceId'] and cand['osmSourceId'] in canonical_ids:
            add_rejection(cand, 'existing_osm_source_id', {'osmSourceId': cand['osmSourceId']})
            continue
        if cand['source'] == 'osm' and cand['osmSourceId']:
            current = canonical_core_by_id.get(cand['osmSourceId'])
            add_rejection(cand, 'stale_or_nonbuilding_osm_source', {'osmSourceId': cand['osmSourceId'], 'currentKind': current['kind'] if current else 'absent_from_current_pbf'})
            continue
        if cand['area'] < 8.0:
            add_rejection(cand, 'degenerate_or_too_small', {'area': round(cand['area'], 3)})
            continue
        cx, cz = geom.centroid.x, geom.centroid.y
        # The projection origin is south of Monas. Test the quantized footprint,
        # including edge crossings, not an origin-relative box or centroid.
        if monas.intersects(geom) and (overlap := monas.intersection(geom).area) > 0:
            add_rejection(cand, 'monas_park_exclusion', {'owner': park['id'], 'intersectionArea': round(overlap, 3)})
            continue
        zone = next((name for name, bb in compound_exclusions if bbox_contains(bb, cx, cz)), None)
        if zone:
            rings = []
            for piece in extract_polygons(geom):
                pr = polygon_to_runtime(piece)
                if pr:
                    rings.append(pr)
            minx, minz, maxx, maxz = geom.bounds
            add_rejection(cand, 'bespoke_compound_context', {
                'zone': zone, 'bbox': [round(minx, 2), round(minz, 2), round(maxx, 2), round(maxz, 2)],
                'rings': rings,
            })
            continue

        geom_pieces = extract_polygons(geom)
        primary_piece = max(geom_pieces, key=lambda p: p.area, default=None)
        if primary_piece is not None:
            area_ext, perim_ext, eff_w, eff_l = exterior_dimensions(primary_piece)
            narrow_strip = (eff_w < 2.5 and eff_l / max(0.2, eff_w) > 4.5) or (eff_w < 1.9 and perim_ext > 28)
            if narrow_strip:
                rings = polygon_to_runtime(primary_piece)
                add_rejection(cand, 'sliver', {
                    'perimeter': round(perim_ext, 3), 'effectiveWidth': round(eff_w, 3), 'effectiveLength': round(eff_l, 3),
                    'sourceConfidence': cand.get('sourceConfidence'), 'sliverClass': 'subphysical_width' if eff_w < 1.9 else 'narrow_strip_detection_artifact',
                    'ring': rings[0] if rings else None,
                })
                continue

        bad = False
        # Exact building/part overlap. Elevated parts do not suppress ground-level detections unless their vertical ranges overlap.
        if blocker_tree:
            for idx in blocker_tree.query(geom, predicate='intersects'):
                ob = blockers[int(idx)]
                try:
                    inter = geom.intersection(ob['geom']).area
                except Exception:
                    continue
                if inter <= 0.25:
                    continue
                ov_top = float(cand['heightRaw']) if cand['heightRaw'] else (float(cand['floorsRaw']) * 3.4 if cand['floorsRaw'] else 12.0)
                vertical_overlap = not (ob['minH'] >= ov_top or 0.0 >= ob['top'])
                if not vertical_overlap:
                    continue
                coverage = inter / max(geom.area, 1e-9)
                containment = inter / max(min(geom.area, ob['geom'].area), 1e-9)
                union = geom.area + ob['geom'].area - inter
                iou = inter / max(union, 1e-9)
                bespoke = ob['id'] in bespoke_ids
                if coverage >= (0.25 if bespoke else 0.5) or iou >= 0.4 or containment >= (0.55 if bespoke else 0.9):
                    add_rejection(cand, 'osm_overlap', {'owner': ob['id'], 'coverage': round(coverage, 4), 'containment': round(containment, 4), 'iou': round(iou, 4), 'intersectionArea': round(inter, 3), 'bespoke': bool(bespoke)})
                    bad = True
                    break
        if bad:
            continue

        # Actual line-to-polygon clearances, not centroid-only proxies.
        def line_hit(tree, items, clearance_fn):
            if not tree:
                return None
            for idx in tree.query(geom, predicate='intersects'):
                item = items[int(idx)]
                dist = geom.distance(item['geom'])
                clearance = clearance_fn(item)
                if dist < clearance:
                    return {'owner': item['id'], 'distance': round(dist, 3), 'clearance': round(clearance, 3)}
            # distance is also relevant when the line only enters the bbox edge rather than the polygon itself
            for idx in tree.query(geom.buffer(12.0), predicate='intersects'):
                item = items[int(idx)]
                dist = geom.distance(item['geom'])
                clearance = clearance_fn(item)
                if dist < clearance:
                    return {'owner': item['id'], 'distance': round(dist, 3), 'clearance': round(clearance, 3)}
            return None

        hit = line_hit(rail_tree, rail_items, lambda item: 3.4)
        if hit:
            add_rejection(cand, 'rail_clearance', hit); continue
        hit = line_hit(road_tree, road_items, lambda item: item['halfW'] + (4.5 if item['major'] and geom.area < 70.0 else 0.5))
        if hit:
            add_rejection(cand, 'road_carriageway_overlap', hit); continue
        hit = line_hit(water_line_tree, water_lines, lambda item: item['halfW'])
        if hit:
            add_rejection(cand, 'waterway_clearance', hit); continue
        if water_poly_tree:
            for idx in water_poly_tree.query(geom, predicate='intersects'):
                wp = water_polys[int(idx)]
                inter = geom.intersection(wp['geom']).area
                if inter > 1.0 or wp['geom'].covers(geom.centroid):
                    add_rejection(cand, 'water_polygon_overlap', {'owner': wp['id'], 'intersectionArea': round(inter, 3)})
                    bad = True
                    break
        if bad:
            continue

        # Duplicate ML detections: exact polygon overlap, containment, and IoU. Never a centroid hash.
        duplicate = None
        nearby = []
        seen_nearby = set()
        for key in grid_keys_for_geom(geom):
            for item in accepted_grid.get(key, []):
                if item['id'] not in seen_nearby:
                    seen_nearby.add(item['id'])
                    nearby.append(item)
        for item in nearby:
            other = item['geom']
            if not geom.intersects(other):
                continue
            inter = geom.intersection(other).area
            if inter <= 0.25:
                continue
            coverage = inter / max(geom.area, 1e-9)
            containment = inter / max(min(geom.area, other.area), 1e-9)
            iou = inter / max(geom.area + other.area - inter, 1e-9)
            if coverage >= 0.5 or containment >= 0.85 or iou >= 0.4:
                duplicate = {'owner': item['id'], 'coverage': round(coverage, 4), 'containment': round(containment, 4), 'iou': round(iou, 4)}
                break
        if duplicate:
            add_rejection(cand, 'duplicate_overture_detection', duplicate)
            continue

        cand['geom'] = geom
        accepted_candidates.append(cand)
        grid_item = {'id': stable_ov_id(cand['ovId']), 'geom': geom}
        for key in grid_keys_for_geom(geom):
            accepted_grid[key].append(grid_item)

    final_rows = []
    rejected_counts = Counter()
    rejection_ids = set()
    accepted_candidate_ids = {stable_ov_id(cand['ovId']) for cand in accepted_candidates}
    for cand in accepted_candidates:
        piece_polys = extract_polygons(cand['geom'])
        piece_polys.sort(key=lambda p: p.area, reverse=True)
        emitted = 0
        for piece_index, poly in enumerate(piece_polys):
            rings = polygon_to_runtime(poly)
            if rings is None:
                stats['clipped_degenerate_output'] += 1
                continue
            oid = stable_ov_id(cand['ovId'], piece_index)
            pts = [(rings[0][i] * QD, rings[0][i + 1] * QD) for i in range(0, len(rings[0]), 2)]
            area = abs(ring_area_m(pts))
            if cand['heightRaw'] is not None and math.isfinite(float(cand['heightRaw'])) and 2.5 <= float(cand['heightRaw']) <= 500.0:
                h_val, hs, height_source = round(float(cand['heightRaw']), 1), 0, 'verified_overture_height'
            elif cand['floorsRaw'] is not None and 1 <= int(cand['floorsRaw']) <= 80:
                h_val, hs, height_source = round(int(cand['floorsRaw']) * 3.4, 1), 1, 'inferred_overture_floors'
            else:
                rnd = det_hash01(oid)
                if area < 65.0: h_val = 4.2
                elif area < 140.0: h_val = 4.2 if rnd < 0.42 else 6.8
                elif area < 320.0: h_val = 7.0 if rnd < 0.55 else 10.2
                elif area < 900.0: h_val = 10.5 if rnd < 0.60 else 13.8
                else: h_val = 14.0 if rnd < 0.65 else 20.5
                hs, height_source = 2, 'missing_procedural_estimate'
            cls_raw = str(cand['class'] or cand['subtype'] or '').strip().lower()
            t_val = CLASS_TO_JAKSIM_TYPE.get(cls_raw) or CLASS_TO_JAKSIM_TYPE.get(str(cand['subtype'] or '').strip().lower())
            rsh = str(cand['roofShape'] or '').strip().lower()
            rf = 0 if rsh in ('flat', 'skillion') else 1 if rsh in ('gabled', 'hipped', 'pyramidal', 'pitched') else (1 if h_val <= 9.5 and area <= 340.0 and t_val not in ('industrial', 'commercial', 'office', 'parking', 'apartments') else 0)
            row = {
                'k': 'b', 'id': oid, 'r': rings, 'h': h_val, 'hs': hs, 'rf': rf, 'st': 0,
                'ovSrc': cand['source'], 'ovId': cand['ovId'], 'heightSource': height_source,
                'cf': 'high' if cand['source'] == 'osm' else 'medium' if cand['source'] == 'ms' else 'low',
                'srcConf': cand.get('sourceConfidence'),
                'prov': {'source': 'overture', 'release': OVERTURE_RELEASE, 'osmSourceId': cand['osmSourceId']},
            }
            if piece_index:
                row['mp'] = stable_ov_id(cand['ovId'])
            if t_val:
                row['t'] = t_val
            if cand['name']:
                row['n'] = cand['name'][:80]
            if row['srcConf'] is None:
                del row['srcConf']
            final_rows.append(row)
            emitted += 1
        if not emitted:
            add_rejection(cand, 'quantized_degenerate')

    # Recompute exact rejection counts after final filtering.
    for rej in rejections:
        rejected_counts[rej['reason']] += 1
        rejection_ids.add(rej['id'])
    post_acceptance_rejections = sum(1 for rej in rejections if rej['id'] in accepted_candidate_ids)
    final_rows.sort(key=lambda r: r['id'])
    by_source = Counter(r.get('ovSrc') or 'unknown' for r in final_rows)
    heights_real = sum(1 for r in final_rows if r.get('hs') == 0)
    audit_path = OUT_PATH.replace('.json.gz', '-rejections.json.gz')
    payload = {
        'meta': {
            'release': OVERTURE_RELEASE, 'q': QD, 'slab': core, 'totalOverture': len(rows),
            'candidates': len(candidates), 'acceptedCandidates': len(accepted_candidates), 'added': len(final_rows),
            'bySource': dict(by_source), 'heightsReal': heights_real,
            'rejected': dict(rejected_counts), 'geometry': dict(geom_stats),
            'holesOutput': sum(max(0, len(r.get('r', [])) - 1) for r in final_rows),
            'multiPieceOutput': sum(1 for r in final_rows if r.get('mp')),
            'inputSHA256': input_sha, 'inputFingerprintSHA256': input_sha,
            'canonicalSHA256': canonical_sha, 'fetcherSHA256': fetcher_sha,
            'rejectionLedger': audit_path, 'prefiltered': 'canonical-quantized-v2',
            'accounting': {
                'acceptedCandidatesBeforeContext': len(accepted_candidates),
                'postAcceptanceRejections': post_acceptance_rejections,
                'multiPieceOutput': sum(1 for r in final_rows if r.get('mp')),
                'formula': 'added = acceptedCandidatesBeforeContext - postAcceptanceRejections + multiPieceOutput',
            },
            'waterwayTunnelIds': waterway_tunnel_ids,
        },
        'buildings': final_rows,
    }
    write_gz(OUT_PATH, payload)
    write_gz(audit_path, {'meta': payload['meta'], 'rejections': rejections})
    print(f"[fetch-gapfill] wrote {OUT_PATH}: rows={len(rows)} candidates={len(candidates)} accepted={len(final_rows)} rejected={dict(rejected_counts)} bySource={dict(by_source)} holes={payload['meta']['holesOutput']} ledger={audit_path} in {time.time() - t0:.1f}s", flush=True)


if __name__ == '__main__':
    main()
