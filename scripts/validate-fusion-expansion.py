#!/usr/bin/env python3
"""Independent geometric validation of the canonical PBF east-pilot merge."""
import gzip
import json
import math
import re
import sys
from collections import defaultdict

from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.validation import make_valid

Q = 0.5
CORE = [-4450.0, -1985.0, 1185.0, 7150.0]
PILOT = [840.0, 1260.0, 2520.0, 5040.0]
EXPANSION = [1185.0, 1260.0, 2520.0, 5040.0]
CORE_BOX = box(*CORE)
EXP_BOX = box(*EXPANSION)
UNION = unary_union([CORE_BOX, EXP_BOX])
WEST_STRIP = box(1184.8, EXPANSION[1], 1185.0, EXPANSION[3])
EAST_STRIP = box(1185.0, EXPANSION[1], 1185.8, EXPANSION[3])


def load(path):
    with gzip.open(path, 'rt', encoding='utf8') as f:
        return json.load(f)


def mm_line(flat):
    return [(flat[i] / 1000.0, flat[i + 1] / 1000.0) for i in range(0, len(flat), 2)]


def q_line(flat):
    return [(flat[i] * Q, flat[i + 1] * Q) for i in range(0, len(flat), 2)]


def canon_poly(rec):
    parts = []
    for part in rec['geom'].get('rings') or []:
        try:
            p = Polygon(mm_line(part[0]), [mm_line(x) for x in part[1:]])
            if not p.is_valid:
                p = make_valid(p)
            if p.geom_type == 'Polygon':
                parts.append(p)
            elif hasattr(p, 'geoms'):
                parts.extend(g for g in p.geoms if g.geom_type == 'Polygon')
        except Exception:
            pass
    return unary_union(parts) if parts else None


def runtime_poly(rec):
    if not rec.get('r') or not rec['r'][0]:
        return None
    try:
        return Polygon(q_line(rec['r'][0]), [q_line(x) for x in rec['r'][1:]])
    except Exception:
        return None


def area_geom(rec):
    g = runtime_poly(rec)
    return g.area if g else 0.0


def runtime_line(rec):
    pts = q_line(rec.get('p') or [])
    return LineString(pts) if len(pts) >= 2 else None


def canon_line(rec):
    pts = mm_line(rec['geom'].get('points') or [])
    return LineString(pts) if len(pts) >= 2 else None


def crosses_seam_line(line):
    if line is None or line.is_empty:
        return False
    return (not line.intersection(WEST_STRIP).is_empty) and (not line.intersection(EAST_STRIP).is_empty)


def crosses_seam_poly(poly):
    if poly is None or poly.is_empty:
        return False
    west = box(EXPANSION[0] - 2.0, EXPANSION[1], EXPANSION[0], EXPANSION[3])
    east = box(EXPANSION[0], EXPANSION[1], EXPANSION[0] + 2.0, EXPANSION[3])
    return poly.intersection(west).area > 0.05 and poly.intersection(east).area > 0.05


def id_matches_source(out_id, source_id):
    return out_id == source_id or out_id.startswith(source_id + '_')


def main():
    raw = load('public/data/jakpus-expanded.json.gz')
    canon = load('public/data/osm-fusion.json.gz')
    cov = json.load(open('.dev/expansion-coverage.json'))
    failures = []
    meta = raw[0]
    if meta.get('slab') != [-4450, -1985, 2520, 7150]:
        failures.append('expanded rectangular slab mismatch')
    if meta.get('coverage', {}).get('expansion') != EXPANSION:
        failures.append('coverage expansion metadata mismatch')

    rows = [r for r in raw[1:] if isinstance(r, dict)]
    ids = defaultdict(int)
    for r in rows:
        if r.get('id'):
            ids[r['id']] += 1
    dup = [k for k, v in ids.items() if v > 1]
    if dup:
        failures.append('duplicate output ids: ' + ','.join(dup[:8]))

    by_id = {r.get('id'): r for r in rows if r.get('id')}
    canon_by_id = {r['id']: r for r in canon['records']}
    expansion = [r for r in canon['records'] if r.get('zoneFlags', {}).get('expansion')]
    rejected = {(x.get('id'), x.get('kind')): x for x in cov.get('rejections', [])}

    # Source-to-compile disposition for polygon and line topology. Points are count-audited separately because runtime stores them in packed singletons.
    missing = []
    accepted = defaultdict(int)
    for cr in expansion:
        kind = cr['kind']
        if kind not in ('building', 'part', 'area', 'fountainArea', 'road', 'rail', 'waterway'):
            continue
        if (cr['id'], kind) in rejected:
            continue
        if kind in ('road', 'rail', 'waterway') and cr['attrs'].get('tunnel'):
            continue
        matches = [r for rid, r in by_id.items() if r.get('prov') == 'osm-pbf' and id_matches_source(rid, cr['id'])]
        expected_k = {'building': 'b', 'part': 'p', 'area': 'a', 'fountainArea': 'a', 'road': 'r', 'rail': 'l', 'waterway': 'w'}[kind]
        matches = [r for r in matches if r.get('k') == expected_k]
        if matches:
            accepted[kind] += 1
        else:
            missing.append((cr['id'], kind))
    if missing:
        failures.append('unaccounted canonical topology: ' + json.dumps(missing[:8]))

    # Anchors must exist and preserve clipped source area within quantization tolerance.
    anchor_report = {}
    for aid in ('w176433009', 'w208651820'):
        cr = canon_by_id.get(aid)
        rr = by_id.get(aid)
        if not cr or not rr:
            failures.append('missing pilot anchor ' + aid)
            continue
        cg = canon_poly(cr)
        rg = runtime_poly(rr)
        if cg is None or rg is None:
            failures.append('invalid anchor geometry ' + aid)
            continue
        expected = cg.intersection(UNION).area
        ratio = rg.area / expected if expected else 0
        anchor_report[aid] = {'sourceArea': round(expected, 2), 'outputArea': round(rg.area, 2), 'ratio': round(ratio, 5), 'holes': len(rr.get('r', [])) - 1}
        if not (0.97 <= ratio <= 1.03):
            failures.append(f'anchor area drift {aid}: {ratio:.4f}')
        minx, minz, maxx, maxz = rg.bounds
        if not (EXPANSION[0] <= minx and maxx <= EXPANSION[2] and EXPANSION[1] <= minz and maxz <= EXPANSION[3]):
            failures.append('anchor outside pilot expansion ' + aid)

    # Every new PBF polygon vertex must stay inside the exact L-shaped union, within half-quantization tolerance.
    outside = []
    union_test = UNION.buffer(0.26)
    for rr in rows:
        if rr.get('prov') != 'osm-pbf' or rr.get('k') not in ('b', 'p', 'a'):
            continue
        g = runtime_poly(rr)
        if g and not union_test.covers(g):
            outside.append(rr['id'])
    if outside:
        failures.append('new polygons outside union coverage: ' + ','.join(outside[:8]))

    # Seam continuity is geometric, not vertex counting: a source line crossing x=1185 must still occupy both sides in output.
    line_seam_total = 0
    line_seam_fail = []
    for cr in expansion:
        if cr['kind'] not in ('road', 'rail', 'waterway') or cr['attrs'].get('tunnel'):
            continue
        cl = canon_line(cr)
        if not crosses_seam_line(cl):
            continue
        line_seam_total += 1
        expected_k = {'road': 'r', 'rail': 'l', 'waterway': 'w'}[cr['kind']]
        outs = [r for r in rows if r.get('prov') == 'osm-pbf' and r.get('k') == expected_k and id_matches_source(r.get('id', ''), cr['id'])]
        if not any(crosses_seam_line(runtime_line(r)) for r in outs):
            line_seam_fail.append(cr['id'])
    if line_seam_fail:
        failures.append('broken line seam continuity: ' + ','.join(line_seam_fail[:8]))

    poly_seam_total = 0
    poly_seam_fail = []
    for cr in expansion:
        if cr['kind'] not in ('building', 'part', 'area', 'fountainArea'):
            continue
        cg = canon_poly(cr)
        if not crosses_seam_poly(cg):
            continue
        poly_seam_total += 1
        expected_k = {'building': 'b', 'part': 'p', 'area': 'a', 'fountainArea': 'a'}[cr['kind']]
        outs = [r for r in rows if r.get('prov') == 'osm-pbf' and r.get('k') == expected_k and id_matches_source(r.get('id', ''), cr['id'])]
        merged = unary_union([runtime_poly(r) for r in outs if runtime_poly(r)]) if outs else None
        if merged is None or not crosses_seam_poly(merged):
            poly_seam_fail.append(cr['id'])
    if poly_seam_fail:
        failures.append('broken polygon seam continuity: ' + ','.join(poly_seam_fail[:8]))

    # Courtyards: count canonical holes whose outer ring intersects expansion and compare against holes carried by matching output records.
    canon_exp_holes = 0
    output_matched_holes = 0
    hole_fail = []
    for cr in expansion:
        if cr['kind'] not in ('building', 'part', 'area', 'fountainArea'):
            continue
        hole_count = sum(max(0, len(part) - 1) for part in cr['geom'].get('rings') or [])
        if not hole_count:
            continue
        canon_exp_holes += hole_count
        expected_k = {'building': 'b', 'part': 'p', 'area': 'a', 'fountainArea': 'a'}[cr['kind']]
        outs = [r for r in rows if r.get('prov') == 'osm-pbf' and r.get('k') == expected_k and id_matches_source(r.get('id', ''), cr['id'])]
        out_holes = sum(max(0, len(r.get('r', [])) - 1) for r in outs)
        output_matched_holes += out_holes
        if outs and out_holes == 0:
            hole_fail.append(cr['id'])
    if hole_fail:
        failures.append('courtyards dropped entirely: ' + ','.join(hole_fail[:8]))

    report = {
        'records': len(raw),
        'canonicalExpansion': len(expansion),
        'acceptedTopology': dict(accepted),
        'anchors': anchor_report,
        'lineSeam': {'total': line_seam_total, 'failed': len(line_seam_fail)},
        'polygonSeam': {'total': poly_seam_total, 'failed': len(poly_seam_fail)},
        'holes': {'canonicalExpansionInput': canon_exp_holes, 'matchedOutput': output_matched_holes, 'allOutput': sum(max(0, len(r.get('r', [])) - 1) for r in rows if r.get('k') in ('b', 'p', 'a'))},
        'rejections': len(cov.get('rejections', [])),
        'failures': failures,
    }
    print(json.dumps(report, indent=2))
    if failures:
        sys.exit(1)


if __name__ == '__main__':
    main()
