"""
Builds the Limkokwing Smart Campus GIS foundation from the hand-digitized
pixel geometry in campus_source.py.

Outputs (relative to project root):
  qgis/campus-data.gpkg, qgis/field-collection.gpkg
  geojson/*.geojson, network/*
  inventory/*.csv, source/original_campus_layout.jgw
  build_report.json  (numbers used by validation_report.md)

Coordinates are LOCAL DRAWING METRES (x east, y north, origin = bottom-left of
the image).  No CRS is assigned on purpose: the drawing has not been georeferenced.
"""
import os, sys, json, csv, math
import pandas as pd, geopandas as gpd, networkx as nx
from shapely.geometry import Polygon, LineString, Point, mapping
from shapely.ops import unary_union
import pyogrio

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from campus_source import *

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(ROOT, *a)
S = M_PER_PX
SRC = "digitized_from_image"
UNV = "unverified"
CRS_NAME = "LOCAL_DRAWING_METRES"

def T(pt): return (round(pt[0]*S, 3), round((IMG_H-pt[1])*S, 3))
def poly(pts): return Polygon([T(p) for p in pts])
def line(pts): return LineString([T(p) for p in pts])
def pnt(pt): return Point(T(pt))
def r2(v): return round(float(v), 2)

# ----------------------------------------------------------------- schemas
STR, F, I = "object", "float64", "Int64"
SCHEMAS = {
 "campus_boundary": ("Polygon", {"boundary_id":STR,"name":STR,"area_m2_approx":F,"geometry_source":STR,"verification_status":STR,"confidence":STR,"notes":STR}),
 "buildings": ("Polygon", {"building_id":STR,"building_code":STR,"building_name":STR,"building_type":STR,"number_of_floors":I,"accessibility":STR,"label_on_source":STR,"area_m2_approx":F,"geometry_source":STR,"verification_status":STR,"confidence":STR,"notes":STR}),
 "facilities": ("Point", {"facility_id":STR,"legend_no":STR,"facility_name":STR,"facility_type":STR,"building_id":STR,"floor_number":I,"local_x":F,"local_y":F,"latitude":F,"longitude":F,"geometry_source":STR,"verification_status":STR,"confidence":STR,"notes":STR}),
 "indoor_rooms": ("Polygon", {"room_id":STR,"building_id":STR,"floor_id":STR,"room_name":STR,"room_number":STR,"room_type":STR,"area_m2":F,"geometry_source":STR,"verification_status":STR,"notes":STR}),
 "indoor_corridors": ("LineString", {"corridor_id":STR,"building_id":STR,"floor_id":STR,"width_m":F,"accessibility":STR,"geometry_source":STR,"verification_status":STR,"notes":STR}),
 "entrances": ("Point", {"entrance_id":STR,"building_id":STR,"entrance_name":STR,"entrance_type":STR,"step_free":STR,"local_x":F,"local_y":F,"latitude":F,"longitude":F,"horizontal_accuracy_m":F,"geometry_source":STR,"verification_status":STR,"notes":STR}),
 "outdoor_pathways": ("LineString", {"path_id":STR,"path_name":STR,"from_node":STR,"to_node":STR,"length_m_approx":F,"surface":STR,"width_m":F,"accessibility":STR,"geometry_source":STR,"verification_status":STR,"confidence":STR,"notes":STR}),
 "intersections": ("Point", {"node_id":STR,"node_type":STR,"degree":I,"local_x":F,"local_y":F,"latitude":F,"longitude":F,"geometry_source":STR,"verification_status":STR,"notes":STR}),
 "stairs_and_ramps": ("LineString", {"feature_id":STR,"feature_type":STR,"building_id":STR,"from_floor_id":STR,"to_floor_id":STR,"gradient_pct":F,"width_m":F,"handrail":STR,"geometry_source":STR,"verification_status":STR,"notes":STR}),
 "restricted_areas": ("Polygon", {"area_id":STR,"area_name":STR,"restriction_type":STR,"access_level":STR,"geometry_source":STR,"verification_status":STR,"notes":STR}),
 "qr_checkpoints": ("Point", {"checkpoint_id":STR,"checkpoint_name":STR,"qr_payload":STR,"building_id":STR,"floor_id":STR,"location_type":STR,"latitude":F,"longitude":F,"local_x":F,"local_y":F,"linked_node_id":STR,"verification_status":STR,"installation_status":STR,"geometry_source":STR,"notes":STR}),
 "outdoor_roads": ("LineString", {"road_id":STR,"road_name":STR,"road_class":STR,"vehicle_access":STR,"pedestrian_access":STR,"length_m_approx":F,"geometry_source":STR,"verification_status":STR,"confidence":STR,"notes":STR}),
 "site_areas": ("Polygon", {"area_id":STR,"area_type":STR,"area_name":STR,"area_m2_approx":F,"geometry_source":STR,"verification_status":STR,"confidence":STR,"notes":STR}),
 "network_nodes": ("Point", {"node_id":STR,"node_type":STR,"degree":I,"local_x":F,"local_y":F,"linked_intersection_id":STR,"geometry_source":STR,"verification_status":STR,"notes":STR}),
 "network_edges": ("LineString", {"edge_id":STR,"from_node":STR,"to_node":STR,"route_type":STR,"length_m_approx":F,"directed":STR,"access_restriction":STR,"surface":STR,"step_free":STR,"source_path_id":STR,"geometry_source":STR,"verification_status":STR,"confidence":STR,"notes":STR}),
}
# non-spatial indoor-model tables (schema only, no data until floor plans / indoor survey exist)
TABLES = {
 "building_floors": {"floor_id":STR,"building_id":STR,"floor_number":I,"floor_name":STR,"elevation_m":F,"plan_source":STR,"verification_status":STR,"notes":STR},
 "floor_connections": {"connection_id":STR,"connection_type":STR,"building_id":STR,"from_floor_id":STR,"to_floor_id":STR,"from_node_id":STR,"to_node_id":STR,"step_free":STR,"travel_time_s":F,"verification_status":STR,"notes":STR},
 "room_corridor_links": {"link_id":STR,"room_id":STR,"corridor_id":STR,"door_node_id":STR,"door_width_m":F,"step_free":STR,"verification_status":STR,"notes":STR},
 "indoor_nodes": {"indoor_node_id":STR,"building_id":STR,"floor_id":STR,"node_type":STR,"room_id":STR,"corridor_id":STR,"local_x":F,"local_y":F,"verification_status":STR,"notes":STR},
 "indoor_edges": {"indoor_edge_id":STR,"building_id":STR,"floor_id":STR,"from_node":STR,"to_node":STR,"edge_type":STR,"length_m":F,"step_free":STR,"verification_status":STR,"notes":STR},
}

def frame(layer, rows):
    gt, sch = SCHEMAS[layer]
    cols = list(sch)
    df = pd.DataFrame(rows, columns=cols+["geometry"]) if rows else pd.DataFrame(columns=cols+["geometry"])
    for c, t in sch.items():
        if t == STR: df[c] = df[c].astype(object)
        elif t == F: df[c] = pd.to_numeric(df[c].map(lambda v: None if v is pd.NA else v), errors="coerce").astype("float64")
        else: df[c] = df[c].astype(t)
    return gpd.GeoDataFrame(df, geometry="geometry", crs=None)

def blank(sch): return {c: None for c in sch}

layers = {}

# ---- campus boundary
bnd = poly(BOUNDARY)
layers["campus_boundary"] = frame("campus_boundary", [[ "BND-001","Campus site (visual extent)", r2(bnd.area), SRC, UNV, "low", BOUNDARY_NOTE, bnd ]])

# ---- buildings
rows = []
for bid, code, name, pts, conf, note in BUILDINGS:
    g = poly(pts)
    rows.append([bid, code, name, "unclassified", pd.NA, "unknown",
                 (name if code else None), r2(g.area), SRC, UNV, conf,
                 (note + " " if note else "") + "Floors, use and accessibility not shown on the site layout.", g])
bld = frame("buildings", rows)
layers["buildings"] = bld
bgeom = {r.building_id: r.geometry for r in bld.itertuples()}

# ---- site areas (clipped so they do not overlap buildings)
allb = unary_union(list(bgeom.values()))
rows = []
for aid, typ, name, pts, conf, note in SITE_AREAS:
    g = poly(pts).difference(allb)
    if g.geom_type != "Polygon":
        g = max(g.geoms, key=lambda x: x.area)
    rows.append([aid, typ, name, r2(g.area), SRC, UNV, conf, note, g])
layers["site_areas"] = frame("site_areas", rows)

# ---- roads
rows = []
for rid, name, cls, pts, conf in ROADS:
    g = line(pts)
    rows.append([rid, name, cls, "yes", "unknown", r2(g.length), SRC, UNV, conf,
                 "Centre line drawn through visible road band; lane layout not digitized." ])
layers["outdoor_roads"] = frame("outdoor_roads", [r[:-0 or None] + [line(ROADS[i][3])] for i, r in enumerate(rows)])

# ---- network (nodes + edges) and pathways
G = nx.Graph()
node_pt = {k: Point(T((v[0], v[1]))) for k, v in NODES.items()}
path_geom = {}
rows_p, rows_e = [], []
for pid, name, pts, conf, note in PATHS:
    g = line(pts)
    a, b = EDGE_NODES[pid]
    # snap first/last vertex exactly to node coordinates
    co = list(g.coords); co[0] = node_pt[a].coords[0]; co[-1] = node_pt[b].coords[0]
    g = LineString(co); path_geom[pid] = g
    G.add_edge(a, b, edge_id="E-" + pid[5:], length=g.length, path_id=pid)
    rows_p.append([pid, name, a, b, r2(g.length), "unknown", pd.NA, "unknown", SRC, UNV, conf, note, g])
layers["outdoor_pathways"] = frame("outdoor_pathways", rows_p)
for pid, name, pts, conf, note in PATHS:
    a, b = EDGE_NODES[pid]; g = path_geom[pid]
    rows_e.append(["E-" + pid[5:], a, b, "pedestrian", r2(g.length), "no (bidirectional)", "none_known", "unknown", "unknown", pid,
                   SRC, UNV, conf, "Length calculated from digitized geometry at provisional 0.138 m/px; not field measured.", g])
layers["network_edges"] = frame("network_edges", rows_e)

rows_n, rows_i = [], []
for k, (x, y, kind) in NODES.items():
    g = node_pt[k]; deg = G.degree(k)
    nt = "junction" if deg >= 3 else ("endpoint" if deg == 1 else "bend")
    rows_n.append([k, nt, deg, g.x, g.y, "INT-" + k[1:], SRC, UNV, "Position read from path vertices in the source image."])
    rows_i.append(["INT-" + k[1:], nt, deg, g.x, g.y, pd.NA, pd.NA, SRC, UNV, "Local drawing coordinates only; latitude/longitude to be filled after georeferencing."])
layers["network_nodes"] = frame("network_nodes", [r + [node_pt[r[0]]] for r in rows_n])
layers["intersections"] = frame("intersections", [r + [node_pt["N" + r[0][4:]]] for r in rows_i])

# ---- facilities with a visible numeral
rows = []
for fid, no, name, pt, conf, note in FACILITIES:
    g = pnt(pt)
    rows.append([fid, no, name, "site_facility", None, pd.NA, g.x, g.y, pd.NA, pd.NA, SRC, UNV, conf, note, g])
layers["facilities"] = frame("facilities", rows)

# ---- QR checkpoints: proposed only at network junctions / path ends (not at bends)
rows = []
n = 0
for k in ["N01","N02","N04","N05","N06","N07"]:
    if True:
        n += 1; cid = "QR-%03d" % n; g = node_pt[k]
        lt = "outdoor_junction" if G.degree(k) >= 3 else ("outdoor_path_end" if G.degree(k) == 1 else "outdoor_corner_or_plaza")
        rows.append([cid, "Proposed checkpoint at network node " + k, "LKU-CP-%04d" % n, None, None,
                     lt, pd.NA, pd.NA, g.x, g.y, k,
                     "proposed", "not_installed", "derived_from_network_node",
                     "Proposed from the map only. Final spot to be chosen on site (visibility, shade, foot traffic).", g])
layers["qr_checkpoints"] = frame("qr_checkpoints", rows)

# ---- empty layers (schema only)
for nm in ["indoor_rooms", "indoor_corridors", "entrances", "stairs_and_ramps", "restricted_areas"]:
    layers[nm] = frame(nm, [])

# ----------------------------------------------------------------- write GPKG
gp = P("qgis", "campus-data.gpkg")
if os.path.exists(gp): os.remove(gp)
ORDER = ["campus_boundary","buildings","facilities","indoor_rooms","indoor_corridors","entrances","outdoor_pathways",
         "intersections","stairs_and_ramps","restricted_areas","qr_checkpoints","outdoor_roads","site_areas",
         "network_nodes","network_edges"]
for nm in ORDER:
    pyogrio.write_dataframe(layers[nm], gp, layer=nm, driver="GPKG", geometry_type=SCHEMAS[nm][0])
tables = {}
for nm, sch in TABLES.items():
    df = pd.DataFrame({c: pd.Series(dtype=("object" if t == STR else t)) for c, t in sch.items()})
    tables[nm] = df
    gdf = gpd.GeoDataFrame(df, geometry=gpd.GeoSeries([], crs=None))
    pyogrio.write_dataframe(gdf, gp, layer=nm, driver="GPKG", geometry_type="Unknown")

# legend_items table filled below once defined
# ----------------------------------------------------------------- legend items
LEG = []
def add(group, items, start=1):
    for it in items: LEG.append((group, it))
fa = ["RECEPTION / REDISTRY","BURSARY / FINANCE","STAFF ROOM 1","MEETING ROOM","STUDIO 1","STUDIO 2","STUDIO 3","STUDIO 4"]
ac = ["LECTURE ROOM %d" % i for i in (1,2,3,4,6,7,8,9,10,11)] + ["LIBRARY","B-LIBRARY","STAFF ROOM 2"]
ss = ["STUDENT SERVICES","AMPHITHEATRE 1","STUDIO 5","STUDIO 6","STUDIO 7","STUDIO 8"]
mm = ["MULTIMEDIA LAB %d" % i for i in range(1,6)] + ["AMPHITHEATRE 2","REGISTRY"]
sf = ["1 - STAFF TOILET","2 - PRINTING SHOP","3 - STUDENTS TOILET","4 - STUDIOS","5 - GENERATOR HOUSE","6 - PARKING AREA","7 - VOLLEYBALL COURT","8 - GUARD HOUSE"]
legend_rows = []
for grp, items in [("FACULTY & ADMIN",fa),("ACADEMIC BLOCK",ac),("STUDENT SERVICES",ss),("MULTIMEDIA LABS",mm),("SITE FACILITIES",sf)]:
    for it in items:
        legend_rows.append((grp, it))
located = {"2 - PRINTING SHOP":"FAC-002","3 - STUDENTS TOILET":"FAC-003","6 - PARKING AREA":"FAC-006","7 - VOLLEYBALL COURT":"FAC-007"}
leg_df = pd.DataFrame([{
    "legend_id": "LEG-%03d" % (i+1), "legend_group": g, "label_as_read": t,
    "located_on_map": "yes" if t in located else "no",
    "map_feature_id": located.get(t), "building_id": None,
    "verification_status": UNV,
    "notes": "Legend entry only; the site layout does not show which block or floor holds this room." if t not in located else "Numeral visible on map."}
    for i, (g, t) in enumerate(legend_rows)])
leg_gdf = gpd.GeoDataFrame(leg_df, geometry=gpd.GeoSeries([None]*len(leg_df), crs=None))
pyogrio.write_dataframe(leg_gdf, gp, layer="legend_items", driver="GPKG", geometry_type="Unknown")

# ----------------------------------------------------------------- field-collection GPKG (EPSG:4326, empty)
fp = P("qgis", "field-collection.gpkg")
if os.path.exists(fp): os.remove(fp)
FIELD = {
 "control_points_field": ("Point", {"point_id":STR,"description":STR,"latitude":F,"longitude":F,"horizontal_accuracy_m":F,"gnss_device":STR,"averaged_fix":STR,"measured_by":STR,"measured_on":STR,"photo":STR,"notes":STR}),
 "entrances_field": ("Point", {"entrance_id":STR,"building_id":STR,"entrance_name":STR,"entrance_type":STR,"step_free":STR,"door_width_m":F,"horizontal_accuracy_m":F,"measured_by":STR,"measured_on":STR,"photo":STR,"notes":STR}),
 "qr_checkpoints_field": ("Point", {"checkpoint_id":STR,"checkpoint_name":STR,"installed":STR,"location_type":STR,"horizontal_accuracy_m":F,"measured_by":STR,"measured_on":STR,"photo":STR,"notes":STR}),
 "path_check_points": ("Point", {"check_id":STR,"edge_id":STR,"walkable":STR,"step_free":STR,"surface":STR,"obstruction":STR,"photo":STR,"measured_by":STR,"measured_on":STR,"notes":STR}),
 "building_corners_field": ("Point", {"corner_id":STR,"building_id":STR,"corner_description":STR,"ground_or_roof":STR,"horizontal_accuracy_m":F,"measured_by":STR,"measured_on":STR,"photo":STR,"notes":STR}),
}
for nm, (gt, sch) in FIELD.items():
    df = pd.DataFrame({c: pd.Series(dtype=("object" if t == STR else t)) for c, t in sch.items()})
    gdf = gpd.GeoDataFrame(df, geometry=gpd.GeoSeries([], crs="EPSG:4326"))
    pyogrio.write_dataframe(gdf, fp, layer=nm, driver="GPKG", geometry_type=gt)

# ----------------------------------------------------------------- GeoJSON
def clean(v):
    if v is None or (not isinstance(v, (list, dict)) and pd.isna(v)): return None
    return v.item() if hasattr(v, "item") else v

def write_geojson(gdf, path, name, note=""):
    feats = []
    for _, r in gdf.iterrows():
        props = {c: clean(r[c]) for c in gdf.columns if c != "geometry"}
        feats.append({"type": "Feature", "properties": props, "geometry": mapping(r.geometry)})
    fc = {"type": "FeatureCollection", "name": name,
          "crs": {"type": "name", "properties": {"name": CRS_NAME}},
          "metadata": {"coordinate_system": "Local drawing metres: x = east, y = north, origin at bottom-left corner of source image. NOT geographic coordinates and NOT WGS 84.",
                       "scale": "%.4f m per source pixel (provisional, from the 0-20 m scale bar)" % S,
                       "georeferenced": False, "verification_status": "unverified", "note": note},
          "features": feats}
    with open(path, "w") as f: json.dump(fc, f, indent=1)

GJ_NAMES = {"outdoor_pathways": "pathways"}
for nm in ORDER:
    if nm.startswith("network_"):
        continue
    write_geojson(layers[nm], P("geojson", GJ_NAMES.get(nm, nm) + ".geojson"), nm)
for nm in ["network_nodes", "network_edges"]:
    write_geojson(layers[nm], P("network", nm + ".geojson"), nm, "Preliminary pedestrian network. Connectivity and walkability unverified.")

# ----------------------------------------------------------------- network export (CSV + adjacency JSON for Dijkstra / A*)
nodes_df = pd.DataFrame([{"node_id": r.node_id, "node_type": r.node_type, "degree": int(r.degree), "local_x": r.local_x, "local_y": r.local_y} for r in layers["network_nodes"].itertuples()])
nodes_df.to_csv(P("network", "network_nodes.csv"), index=False)
edges_df = layers["network_edges"].drop(columns="geometry")
edges_df.to_csv(P("network", "network_edges.csv"), index=False)
adj = {k: [] for k in NODES}
for a, b, d in G.edges(data=True):
    adj[a].append({"to": b, "edge_id": d["edge_id"], "length_m": r2(d["length"])})
    adj[b].append({"to": a, "edge_id": d["edge_id"], "length_m": r2(d["length"])})
with open(P("network", "adjacency.json"), "w") as f:
    json.dump({"graph_type": "undirected, weighted by approximate length in metres", "verification_status": "unverified",
               "node_xy_local_m": {k: [node_pt[k].x, node_pt[k].y] for k in NODES}, "adjacency": adj}, f, indent=1)

# ----------------------------------------------------------------- inventory CSVs
inv = []
def inv_add(fid, layer, ftype, name, label, gtype, src, located, bid, conf, notes):
    inv.append(dict(feature_id=fid, layer=layer, feature_type=ftype, name=name, label_on_source=label, geometry_type=gtype,
                    source_kind=src, located_on_map=located, building_id=bid, confidence=conf, verification_status=UNV, notes=notes))
inv_add("BND-001","campus_boundary","campus_boundary","Campus site (visual extent)","", "Polygon","map","yes","","low",BOUNDARY_NOTE)
for b in BUILDINGS: inv_add(b[0],"buildings","building",b[2],b[2] if b[1] else "","Polygon","map","yes",b[0],b[4],b[5])
for a in SITE_AREAS: inv_add(a[0],"site_areas",a[1],a[2],"","Polygon","map","yes","",a[4],a[5])
for r in ROADS: inv_add(r[0],"outdoor_roads","road",r[1],r[1] if r[0]=="ROAD-001" else "","LineString","map","yes","",r[4],"Centre line only.")
for p in PATHS: inv_add(p[0],"outdoor_pathways","pedestrian_path",p[1],"","LineString","map","yes","",p[3],p[4])
for k in NODES: inv_add("INT-"+k[1:],"intersections","network_node",k,"","Point","derived","yes","","medium","Derived from path geometry.")
for f in FACILITIES: inv_add(f[0],"facilities","site_facility",f[2],f[1],"Point","map","yes","",f[4],f[5])
for r in legend_rows:
    inv_add("LEG-%03d" % (legend_rows.index(r)+1),"legend_items","legend_entry",r[1].title() if False else r[1],r[1],"","legend","no" if r[1] not in located else "yes","", "n/a",
            "Listed in the legend only; map position and containing block unknown.")
pd.DataFrame(inv).to_csv(P("inventory","feature_inventory.csv"), index=False)

# control points template
def corner_names(pts):
    cx = sum(p[0] for p in pts)/len(pts); cy = sum(p[1] for p in pts)/len(pts)
    out = []
    for p in pts:
        out.append(("N" if p[1] < cy else "S") + ("E" if p[0] > cx else "W"))
    return out
cps = []
def cp(desc, px, kind, quality, note=""):
    x, y = T(px)
    cps.append({"point_id": "GCP-%02d" % (len(cps)+1), "description": desc, "feature_ref": kind, "pixel_x": px[0], "pixel_y": px[1],
                "local_x_m": x, "local_y_m": y, "candidate_quality": quality, "latitude": "", "longitude": "", "horizontal_accuracy_m": "",
                "gnss_device": "", "measured_by": "", "measured_on": "", "photo_ref": "", "notes": note})
for bid in ["BLD-D","BLD-E-NE","BLD-C-N","BLD-E-W"]:
    b = [x for x in BUILDINGS if x[0] == bid][0]
    for nm, pt in zip(corner_names(b[3]), b[3]):
        cp("%s - %s corner" % (b[2], nm), pt, bid, "high", "Image shows roof outline with an offset side face: survey the GROUND corner and note it.")
a = [x for x in BUILDINGS if x[0]=="BLD-A"][0][3]; c = [x for x in BUILDINGS if x[0]=="BLD-C-S"][0][3]
cp("Large south-east building - far east (Block A) north-east corner", a[1], "BLD-A", "high", "Outer corner of the big building.")
cp("Large south-east building - far east (Block A) south-east corner", a[2], "BLD-A", "high", "Outer corner of the big building.")
cp("Large south-east building - far west (Block C) north-west corner", c[0], "BLD-C-S", "high", "Outer corner of the big building.")
cp("Large south-east building - far west (Block C) south-west corner", c[3], "BLD-C-S", "high", "Outer corner of the big building.")
v = [x for x in SITE_AREAS if x[0]=="AREA-VOLLEY"][0][3]
for nm, pt in zip(corner_names(v), v): cp("Volleyball court - %s corner" % nm, pt, "AREA-VOLLEY", "high", "Painted court edge: sharp and easy to survey.")
cp("Path junction N04 (west promenade meets front sidewalk)", (628,553), "N04", "medium", "Pavement edges are fuzzy; use a clear paving joint.")
cp("Path junction N02 (west promenade / garden link)", (645,262), "N02", "medium", "")
cp("West end of front sidewalk (N05)", (390,612), "N05", "low", "Exact end of sidewalk not clear on source.")
cp("South-west parking lot - north-east corner", (272,566), "AREA-PARK-SW", "medium", "")
cp("South-west parking lot - south-west corner", (84,680), "AREA-PARK-SW", "medium", "")
pd.DataFrame(cps).to_csv(P("inventory","control_points_template.csv"), index=False)

# qr inventory csv
q = layers["qr_checkpoints"].drop(columns="geometry")
q.to_csv(P("inventory","qr_checkpoint_inventory.csv"), index=False)

# world file so the source JPG loads in QGIS on top of the local-metre vectors
with open(P("source","original_campus_layout.jgw"), "w") as f:
    f.write("%.8f\n0.0\n0.0\n%.8f\n%.8f\n%.8f\n" % (S, -S, S/2, IMG_H*S - S/2))

# ----------------------------------------------------------------- validation
rep = {"scale_m_per_px": S, "image_px": [IMG_W, IMG_H], "layer_counts": {}, "checks": {}}
for nm in ORDER: rep["layer_counts"][nm] = int(len(layers[nm]))
inv_ids = [r["feature_id"] for r in inv]
rep["checks"]["all_geometries_valid"] = all(bool(g.is_valid) and not g.is_empty for nm in ORDER for g in layers[nm].geometry)
rep["checks"]["duplicate_ids_in_inventory"] = len(inv_ids) - len(set(inv_ids))
ov = []
bl = list(bgeom.items())
for i in range(len(bl)):
    for j in range(i+1, len(bl)):
        a_ = bl[i][1].intersection(bl[j][1]).area
        if a_ > 0.05: ov.append([bl[i][0], bl[j][0], round(a_, 2)])
rep["checks"]["building_overlaps_m2"] = ov
rep["checks"]["buildings_outside_boundary"] = [k for k, g in bgeom.items() if not bnd.buffer(0.01).contains(g)]
cross = []
for pid, g in path_geom.items():
    for bid, bg in bgeom.items():
        L = g.intersection(bg).length
        if L > 0.3: cross.append([pid, bid, round(L, 2)])
rep["checks"]["paths_crossing_buildings"] = cross
bad = []
for pid, (a_, b_) in EDGE_NODES.items():
    cs = list(path_geom[pid].coords)
    if cs[0] != node_pt[a_].coords[0] or cs[-1] != node_pt[b_].coords[0]: bad.append(pid)
rep["checks"]["edges_not_snapped_to_nodes"] = bad
rep["checks"]["connected_components"] = [sorted(c) for c in nx.connected_components(G)]
rep["checks"]["isolated_nodes"] = [n for n in NODES if n not in G]
hidden = []
ps = list(path_geom.items())
for i in range(len(ps)):
    for j in range(i+1, len(ps)):
        it = ps[i][1].intersection(ps[j][1])
        if not it.is_empty:
            shared = set(EDGE_NODES[ps[i][0]]) & set(EDGE_NODES[ps[j][0]])
            if not shared: hidden.append([ps[i][0], ps[j][0]])
rep["checks"]["path_crossings_without_node"] = hidden
rep["checks"]["building_areas_m2"] = {k: r2(g.area) for k, g in bgeom.items()}
rep["checks"]["path_lengths_m"] = {pid: r2(g.length) for pid, g in path_geom.items()}
src, dst = "N05", "N07"
dj = nx.dijkstra_path(G, src, dst, weight="length"); dl = nx.dijkstra_path_length(G, src, dst, weight="length")
def h(u, v): return node_pt[u].distance(node_pt[v])
ast = nx.astar_path(G, src, dst, heuristic=h, weight="length")
rep["checks"]["routing_smoke_test"] = {"from": src, "to": dst, "dijkstra_path": dj, "length_m_approx": r2(dl), "astar_matches": ast == dj}
rep["checks"]["legend_items"] = len(legend_rows)
rep["checks"]["qr_proposed"] = int(len(layers["qr_checkpoints"]))
rep["checks"]["control_point_candidates"] = len(cps)
rep["checks"]["inventory_rows"] = len(inv)
with open(P("scripts","build_report.json"), "w") as f: json.dump(rep, f, indent=1)
print(json.dumps(rep, indent=1))
