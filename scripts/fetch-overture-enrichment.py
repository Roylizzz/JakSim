#!/usr/bin/env python3
"""
Offline Overture Maps (2026-11-18.0) Jakarta Urban Enrichment Pipeline for JakSim.

Queries Overture Maps cloud-native GeoParquet on AWS S3 (us-west-2) for the exact
JakSim Jakarta bounding box and spatially joins real places (47k+), building heights/
classes/roof attributes (121k+), and urban land-use polygons (1.5k+) onto existing
OSM building IDs in `public/data/jakpus.json.gz` WITHOUT modifying raw OSM geometry.

Output: `public/data/overture-enrichment.json.gz` (compact, deterministic, cached).
Run via: `uv run --with duckdb python3 scripts/fetch-overture-enrichment.py`
"""

import gzip
import hashlib
import json
import math
import os
import re
import sys
import time
from collections import defaultdict

import duckdb

# Locked JakSim metric origin & slab coordinates (matches src/data/osm-loader.js)
LON0 = 106.82752125
LAT0 = -6.1836195
KX = 110672.31793973382
KZ = 110574.0
QD = 0.5

BBOX_LON_MIN = 106.787
BBOX_LON_MAX = 106.839
BBOX_LAT_MIN = -6.249
BBOX_LAT_MAX = -6.165

OVERTURE_RELEASE = "2026-11-18.0"
DATA_PATH = "public/data/jakpus.json.gz"
OUT_PATH = "public/data/overture-enrichment.json.gz"
INVENTORY_PATH = "sites/overture-places.json.gz"

# Priority bonus when multiple Overture Places fall inside one building polygon
CAT_PRIORITY = {
    "hospital": 3.0,
    "college_university": 2.8,
    "school": 2.6,
    "elementary_school": 2.6,
    "high_school": 2.6,
    "middle_school": 2.6,
    "police_department": 2.8,
    "fire_station": 2.8,
    "government_building": 2.6,
    "embassy": 2.8,
    "mosque": 2.6,
    "church": 2.6,
    "temple": 2.5,
    "hotel": 2.4,
    "shopping_center": 2.4,
    "department_store": 2.2,
    "train_station": 2.8,
    "gas_station": 2.5,
    "bank": 2.1,
    "medical_center": 2.0,
    "clinic": 2.0,
    "pharmacy": 1.9,
    "convenience_store": 1.9,
    "supermarket": 2.0,
    "apartment_building": 1.8,
    "office_building": 1.7,
    "corporate_office": 1.6,
    "restaurant": 1.1,
    "cafe": 1.1,
    "coffee_shop": 1.1,
}

# Map Overture base/land_use (subtype, class) -> JakSim INFERRED_LU codes
# 1=res_kampung, 2=res_suburban, 3=res_elite, 4=com_strip, 5=com_cbd,
# 6=civic_inst, 7=park_green, 8=transit_ind, 9=mixed_urban
LU_CLASS_MAP = {
    "residential": 2,
    "commercial": 4,
    "retail": 4,
    "industrial": 8,
    "railway": 8,
    "school": 6,
    "university": 6,
    "college": 6,
    "hospital": 6,
    "medical": 6,
    "religious": 6,
    "civic": 6,
    "institutional": 6,
    "military": 6,
    "park": 7,
    "garden": 7,
    "pitch": 7,
    "playground": 7,
    "recreation_ground": 7,
    "cemetery": 7,
    "grass": 7,
    "forest": 7,
    "meadow": 7,
}

OSM_ID_RE = re.compile(r"^(?:way/|w)(\d+)$|^(?:relation/|r)(\d+)$")


def to_xz(lon, lat):
    return ((lon - LON0) * KX, -(lat - LAT0) * KZ)


def poly_area_abs(ring):
    a = 0.0
    n = len(ring)
    for i in range(n):
        x0, z0 = ring[i]
        x1, z1 = ring[(i + 1) % n]
        a += x0 * z1 - x1 * z0
    return abs(a) * 0.5


def point_in_ring(x, z, ring):
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, zi = ring[i]
        xj, zj = ring[j]
        if (zi > z) != (zj > z):
            if x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi:
                inside = not inside
        j = i
    return inside


def dist_point_to_ring(x, z, ring):
    best = 1e9
    n = len(ring)
    for i in range(n):
        ax, az = ring[i]
        bx, bz = ring[(i + 1) % n]
        dx = bx - ax
        dz = bz - az
        l2 = dx * dx + dz * dz
        t = 0.0 if l2 < 1e-9 else max(0.0, min(1.0, ((x - ax) * dx + (z - az) * dz) / l2))
        d = math.hypot(x - (ax + dx * t), z - (az + dz * t))
        if d < best:
            best = d
    return best


def normalize_osm_source_id(sources):
    if not sources:
        return None
    for s in sources:
        if not isinstance(s, dict):
            continue
        ds = str(s.get("dataset") or "")
        if ds != "OpenStreetMap":
            continue
        rid = str(s.get("record_id") or "")
        if not rid:
            continue
        # Strip Overture version suffix like "w123456@12"
        rid = rid.split("@", 1)[0]
        m = OSM_ID_RE.match(rid)
        if m:
            if m.group(1):
                return "w" + m.group(1)
            if m.group(2):
                return "r" + m.group(2)
    return None


def main():
    force = "--force" in sys.argv
    fingerprint = hashlib.sha256()
    for path in (DATA_PATH, __file__):
        with open(path, "rb") as source:
            fingerprint.update(source.read())
    if not force and "--places-only" not in sys.argv and os.path.exists(INVENTORY_PATH) and os.path.exists(OUT_PATH) and os.path.getsize(OUT_PATH) > 10000:
        try:
            with gzip.open(OUT_PATH, "rt", encoding="utf-8") as f:
                prev = json.load(f)
            if prev.get("meta", {}).get("inputSHA256") == fingerprint.hexdigest() and prev.get("meta", {}).get("placesJoined", 0) >= 5000:
                print(f"[fetch-overture] Cached {OUT_PATH} is up-to-date ({prev['meta']}), skipping (use --force to refresh).")
                return
        except Exception:
            pass

    t0 = time.time()
    print(f"[fetch-overture] Loading OSM footprints from {DATA_PATH}...", flush=True)
    with gzip.open(DATA_PATH, "rt", encoding="utf-8") as f:
        raw_osm = json.load(f)
    qd = float(raw_osm[0].get("q", QD))

    CS = 24.0
    grid = defaultdict(list)
    bldg_by_id = {}
    for rec in raw_osm[1:]:
        if rec.get("k") != "b":
            continue
        rings = rec.get("r")
        if not rings or not rings[0] or len(rings[0]) < 6:
            continue
        flat = rings[0]
        ring = [(flat[i] * qd, flat[i + 1] * qd) for i in range(0, len(flat) - 1, 2)]
        xs = [p[0] for p in ring]
        zs = [p[1] for p in ring]
        x0, x1 = min(xs), max(xs)
        z0, z1 = min(zs), max(zs)
        cx, cz = (x0 + x1) * 0.5, (z0 + z1) * 0.5
        bid = str(rec["id"])
        item = {
            "id": bid,
            "ring": ring,
            "x0": x0, "x1": x1, "z0": z0, "z1": z1,
            "cx": cx, "cz": cz,
            "area": poly_area_abs(ring),
            "hs": rec.get("hs", 1),
        }
        if bid not in bldg_by_id:
            bldg_by_id[bid] = item
        gx0 = int(math.floor((x0 - 8.0) / CS))
        gx1 = int(math.floor((x1 + 8.0) / CS))
        gz0 = int(math.floor((z0 - 8.0) / CS))
        gz1 = int(math.floor((z1 + 8.0) / CS))
        for gx in range(gx0, gx1 + 1):
            for gz in range(gz0, gz1 + 1):
                grid[(gx, gz)].append(item)

    print(f"[fetch-overture] Indexed {len(bldg_by_id)} unique OSM buildings in {time.time() - t0:.1f}s.", flush=True)

    # Auto-derive exact WGS84 bounding box from actual OSM footprints (map-expansion-safe: zero hardcoded bounds!)
    if bldg_by_id:
        min_x = min(b["x0"] for b in bldg_by_id.values())
        max_x = max(b["x1"] for b in bldg_by_id.values())
        min_z = min(b["z0"] for b in bldg_by_id.values())
        max_z = max(b["z1"] for b in bldg_by_id.values())
        bbox_lon_min = round(LON0 + min_x / KX - 0.002, 5)
        bbox_lon_max = round(LON0 + max_x / KX + 0.002, 5)
        bbox_lat_min = round(LAT0 - max_z / KZ - 0.002, 5)
        bbox_lat_max = round(LAT0 - min_z / KZ + 0.002, 5)
    else:
        bbox_lon_min, bbox_lon_max, bbox_lat_min, bbox_lat_max = BBOX_LON_MIN, BBOX_LON_MAX, BBOX_LAT_MIN, BBOX_LAT_MAX
    print(f"[fetch-overture] Derived dynamic WGS84 bbox: lon=[{bbox_lon_min}, {bbox_lon_max}] lat=[{bbox_lat_min}, {bbox_lat_max}]", flush=True)

    def match_building(px, pz, max_edge_dist=7.5):
        arr = grid.get((int(math.floor(px / CS)), int(math.floor(pz / CS))))
        if not arr:
            return None
        # 1) Strict point-in-polygon (smallest containing building wins if nested)
        best_pip = None
        best_pip_a = 1e18
        for b in arr:
            if b["x0"] <= px <= b["x1"] and b["z0"] <= pz <= b["z1"]:
                if point_in_ring(px, pz, b["ring"]) and b["area"] < best_pip_a:
                    best_pip = b
                    best_pip_a = b["area"]
        if best_pip is not None:
            return best_pip
        # 2) Nearest building wall fallback (storefront/curbside POI within max_edge_dist)
        if max_edge_dist <= 0:
            return None
        best_near = None
        best_d = max_edge_dist
        for b in arr:
            if px < b["x0"] - best_d or px > b["x1"] + best_d or pz < b["z0"] - best_d or pz > b["z1"] + best_d:
                continue
            d = dist_point_to_ring(px, pz, b["ring"])
            if d < best_d:
                best_d = d
                best_near = b
        return best_near

    con = duckdb.connect()
    con.execute("INSTALL spatial; LOAD spatial; INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")

    # 1) Query Overture Places
    t1 = time.time()
    print(f"[fetch-overture] Querying Overture {OVERTURE_RELEASE} places...", flush=True)
    places_rows = con.execute(f"""
        SELECT
            names.primary AS pname,
            brand.names.primary AS bname,
            basic_category,
            taxonomy.primary AS tax_primary,
            confidence,
            ST_X(geometry) AS lon,
            ST_Y(geometry) AS lat,
            id, operating_status
        FROM read_parquet('s3://overturemaps-us-west-2/release/{OVERTURE_RELEASE}/theme=places/type=place/*', hive_partitioning=1)
        WHERE bbox.xmin <= {bbox_lon_max} AND bbox.xmax >= {bbox_lon_min}
          AND bbox.ymin <= {bbox_lat_max} AND bbox.ymax >= {bbox_lat_min}
          AND (operating_status IS NULL OR operating_status = 'open')
          AND confidence >= 0.45
    """).fetchall()
    print(f"[fetch-overture] Fetched {len(places_rows)} Overture places in {time.time() - t1:.1f}s.", flush=True)

    # Keep point evidence independent of the legacy nearest-wall join. Rebind
    # against each atlas; a mall's eight display slots are not its inventory.
    inventory = []
    for name, brand, basic, tax, confidence, lon, lat, oid, status in places_rows:
        if lon is None or lat is None or not (name or brand):
            continue
        x, z = to_xz(float(lon), float(lat))
        inventory.append([oid, round(x, 2), round(z, 2), name or "", brand or "", basic or tax or "",
                          round(confidence, 3), status])
    if not inventory:
        raise ValueError("empty Overture inventory")
    inventory.sort()
    with gzip.GzipFile(INVENTORY_PATH, "wb", mtime=0) as f:
        f.write(json.dumps({"release": OVERTURE_RELEASE, "places": inventory},
                           ensure_ascii=False, separators=(",", ":")).encode())
    if "--places-only" in sys.argv:
        print(f"[fetch-overture] {len(inventory)} places in {INVENTORY_PATH}")
        return

    by_id = {}
    place_score = {}
    tenant_lists = defaultdict(list)
    places_joined = 0
    for pname, bname, bcat, tcat, conf, lon, lat, _, _ in places_rows:
        if lon is None or lat is None:
            continue
        px, pz = to_xz(float(lon), float(lat))
        b = match_building(px, pz, 7.5)
        if b is None:
            continue
        bid = b["id"]
        places_joined += 1
        cat = str(bcat or tcat or "").strip().lower()
        name_clean = str(pname or "").strip()[:80]
        brand_clean = str(bname or "").strip()[:60]
        cf = round(float(conf or 0.5), 2)
        sc = CAT_PRIORITY.get(cat, 0.8) + cf * 2.0 + (0.45 if brand_clean else 0.0) + (0.15 if name_clean else 0.0)
        ent = by_id.get(bid)
        if ent is None:
            ent = {"pc": 1}
            by_id[bid] = ent
            place_score[bid] = -1.0
        else:
            ent["pc"] = ent.get("pc", 0) + 1
        # Collect recognizable retail/cinema/F&B tenants for multi-tenant malls & commercial hubs
        t_label = brand_clean or name_clean
        if t_label and (brand_clean or cat in ("movie_theater", "cinema", "coffee_shop", "cafe", "restaurant", "fast_food_restaurant", "department_store", "supermarket")):
            tenant_lists[bid].append((cf + (0.5 if cat in ("movie_theater", "cinema", "department_store") else 0.0), t_label))
        if sc > place_score[bid]:
            place_score[bid] = sc
            if name_clean:
                ent["n"] = name_clean
            if brand_clean:
                ent["br"] = brand_clean
            else:
                ent.pop("br", None)
            if cat:
                ent["cat"] = cat
            ent["cf"] = cf

    # Attach top-8 unique real-world tenants on multi-tenant hubs (`pc >= 3`)
    for bid, trows in tenant_lists.items():
        ent = by_id.get(bid)
        if not ent or ent.get("pc", 0) < 3:
            continue
        trows.sort(key=lambda x: -x[0])
        seen_t = set()
        top_t = []
        primary_lo = str(ent.get("n") or "").lower()
        for _, tl in trows:
            tl_lo = tl.lower()
            if tl_lo in seen_t or tl_lo == primary_lo:
                continue
            seen_t.add(tl_lo)
            top_t.append(tl[:40])
            if len(top_t) >= 8:
                break
        if top_t:
            ent["tn"] = top_t

    # 2) Query Overture Buildings (only rows carrying useful real attributes)
    t2 = time.time()
    print(f"[fetch-overture] Querying Overture {OVERTURE_RELEASE} buildings (height/floors/class/roof)...", flush=True)
    bldg_rows = con.execute(f"""
        SELECT
            names.primary AS bname,
            height,
            num_floors,
            subtype,
            class,
            roof_shape,
            roof_color,
            facade_color,
            sources,
            ST_X(ST_Centroid(geometry)) AS lon,
            ST_Y(ST_Centroid(geometry)) AS lat
        FROM read_parquet('s3://overturemaps-us-west-2/release/{OVERTURE_RELEASE}/theme=buildings/type=building/*', hive_partitioning=1)
        WHERE bbox.xmin <= {bbox_lon_max} AND bbox.xmax >= {bbox_lon_min}
          AND bbox.ymin <= {bbox_lat_max} AND bbox.ymax >= {bbox_lat_min}
          AND (
            height IS NOT NULL OR num_floors IS NOT NULL OR class IS NOT NULL
            OR subtype IS NOT NULL OR names.primary IS NOT NULL OR roof_shape IS NOT NULL
          )
    """).fetchall()
    print(f"[fetch-overture] Fetched {len(bldg_rows)} attributed Overture buildings in {time.time() - t2:.1f}s.", flush=True)

    buildings_joined = 0
    heights_filled = 0
    for bname, bh, bfl, bsub, bcls, rshape, rcol, fcol, sources, lon, lat in bldg_rows:
        bid = normalize_osm_source_id(sources)
        b = bldg_by_id.get(bid) if bid else None
        if b is None and lon is not None and lat is not None:
            bx, bz = to_xz(float(lon), float(lat))
            b = match_building(bx, bz, 5.0)
        if b is None:
            continue
        bid = b["id"]
        ent = by_id.get(bid)
        if ent is None:
            ent = {}
            by_id[bid] = ent
        buildings_joined += 1

        if bh is not None and math.isfinite(float(bh)) and 2.5 <= float(bh) <= 500.0:
            h_val = round(float(bh), 1)
            if "h" not in ent or h_val > ent["h"]:
                ent["h"] = h_val
                if b["hs"] != 0:
                    heights_filled += 1
        if bfl is not None and 1 <= int(bfl) <= 100:
            fl_val = int(bfl)
            if "fl" not in ent or fl_val > ent["fl"]:
                ent["fl"] = fl_val
                if "h" not in ent and b["hs"] != 0:
                    heights_filled += 1
        cls_val = str(bcls or bsub or "").strip().lower()
        if cls_val and cls_val not in ("yes", "building") and "cls" not in ent:
            ent["cls"] = cls_val
        if bname and "n" not in ent:
            ent["n"] = str(bname).strip()[:80]
        if rshape and "rs" not in ent:
            ent["rs"] = str(rshape).strip().lower()[:20]
        if rcol and "rc" not in ent:
            ent["rc"] = str(rcol).strip()[:16]

    # 3) Query Overture base/land_use polygons
    t3 = time.time()
    print(f"[fetch-overture] Querying Overture {OVERTURE_RELEASE} land_use polygons...", flush=True)
    lu_rows = con.execute(f"""
        SELECT
            subtype,
            class,
            names.primary AS lname,
            ST_AsGeoJSON(geometry) AS gj
        FROM read_parquet('s3://overturemaps-us-west-2/release/{OVERTURE_RELEASE}/theme=base/type=land_use/*', hive_partitioning=1)
        WHERE bbox.xmin <= {bbox_lon_max} AND bbox.xmax >= {bbox_lon_min}
          AND bbox.ymin <= {bbox_lat_max} AND bbox.ymax >= {bbox_lat_min}
    """).fetchall()
    print(f"[fetch-overture] Fetched {len(lu_rows)} Overture land_use polygons in {time.time() - t3:.1f}s.", flush=True)

    lu_out = []
    for lsub, lcls, lname, gj_str in lu_rows:
        if not gj_str:
            continue
        cls_k = str(lcls or lsub or "").strip().lower()
        t_code = LU_CLASS_MAP.get(cls_k) or LU_CLASS_MAP.get(str(lsub or "").strip().lower())
        if not t_code:
            continue
        try:
            gj = json.loads(gj_str)
        except Exception:
            continue
        gtype = gj.get("type")
        polys = []
        if gtype == "Polygon":
            polys = [gj.get("coordinates", [])]
        elif gtype == "MultiPolygon":
            polys = gj.get("coordinates", [])
        for poly in polys:
            if not poly or not poly[0] or len(poly[0]) < 4:
                continue
            outer = poly[0]
            ring = [to_xz(pt[0], pt[1]) for pt in outer[:-1]]
            if len(ring) < 3 or poly_area_abs(ring) < 60.0:
                continue
            flat_q = []
            for rx, rz in ring:
                flat_q.append(int(round(rx / qd)))
                flat_q.append(int(round(rz / qd)))
            lu_entry = {"t": t_code, "r": flat_q}
            if lname:
                lu_entry["n"] = str(lname).strip()[:80]
            lu_out.append(lu_entry)

    # Sort deterministically for byte-stable cache builds
    sorted_by_id = {k: by_id[k] for k in sorted(by_id.keys())}
    lu_out.sort(key=lambda item: (item["t"], len(item["r"]), item["r"][0] if item["r"] else 0))

    payload = {
        "meta": {
            "release": OVERTURE_RELEASE,
            "inputSHA256": fingerprint.hexdigest(),
            "placesRaw": len(places_rows),
            "placesJoined": places_joined,
            "uniqueBuildingsEnriched": len(sorted_by_id),
            "buildingsRaw": len(bldg_rows),
            "buildingsJoined": buildings_joined,
            "heightsFilled": heights_filled,
            "landusePolys": len(lu_out),
        },
        "byId": sorted_by_id,
        "lu": lu_out,
    }

    tmp_path = OUT_PATH + ".tmp"
    with gzip.open(tmp_path, "wt", encoding="utf-8", compresslevel=9) as f:
        json.dump(payload, f, separators=(",", ":"), ensure_ascii=False)
    os.replace(tmp_path, OUT_PATH)

    sz_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(
        f"[fetch-overture] Wrote {OUT_PATH} ({sz_kb:.1f} KB) in {time.time() - t0:.1f}s: "
        f"uniqueBldgs={len(sorted_by_id)}, placesJoined={places_joined}/{len(places_rows)}, "
        f"bldgsJoined={buildings_joined}, heightsFilled={heights_filled}, luPolys={len(lu_out)}",
        flush=True,
    )


if __name__ == "__main__":
    main()
