"""
Turns the LOCAL drawing coordinates into real coordinates ONCE field control points exist.

Usage:
  python georeference_vectors.py ../inventory/control_points_template.csv [--model similarity|affine]

Input CSV: the control-points template with latitude / longitude (WGS84) filled in for at least 4 rows
(8+ recommended, spread over the whole campus). Rows with empty lat/lon are ignored.

What it does:
  1. Converts each surveyed lat/lon to WGS 84 / UTM 28N (EPSG:32628).
  2. Fits local_x_m/local_y_m -> UTM by least squares (similarity = rotation+uniform scale+shift; affine = 6 parameters).
  3. Prints per-point residuals and RMSE. Read these before trusting anything.
  4. Writes qgis/campus-data-georeferenced.gpkg (EPSG:32628) and geojson_wgs84/*.geojson (EPSG:4326).
Nothing is written unless at least 4 control points are usable.
"""
import os, sys, argparse, json
import numpy as np, pandas as pd, geopandas as gpd, pyogrio
from pyproj import Transformer
from shapely import affinity

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser(); ap.add_argument("csv"); ap.add_argument("--model", default="similarity", choices=["similarity", "affine"])
ap.add_argument("--outdir", default=ROOT); a = ap.parse_args()

df = pd.read_csv(a.csv)
df = df.dropna(subset=["latitude", "longitude", "local_x_m", "local_y_m"])
df = df[(df.latitude.astype(str).str.strip() != "") & (df.longitude.astype(str).str.strip() != "")]
if len(df) < 4: sys.exit("Need at least 4 control points with latitude/longitude; found %d. Nothing written." % len(df))
tr = Transformer.from_crs(4326, 32628, always_xy=True)
E, N = tr.transform(df.longitude.astype(float).values, df.latitude.astype(float).values)
X, Y = df.local_x_m.astype(float).values, df.local_y_m.astype(float).values

if a.model == "similarity":      # E = a*x - b*y + tx ; N = b*x + a*y + ty
    A = np.zeros((2*len(X), 4)); rhs = np.zeros(2*len(X))
    A[0::2] = np.c_[X, -Y, np.ones_like(X), np.zeros_like(X)]; A[1::2] = np.c_[Y, X, np.zeros_like(X), np.ones_like(X)]
    rhs[0::2], rhs[1::2] = E, N
    (p, *_), = [np.linalg.lstsq(A, rhs, rcond=None)[:1]]
    aa, bb, tx, ty = p
    mat = [aa, -bb, bb, aa, tx, ty]   # shapely order: a, b, d, e, xoff, yoff
    pred_E, pred_N = aa*X - bb*Y + tx, bb*X + aa*Y + ty
    print("scale = %.5f, rotation = %.3f deg" % (np.hypot(aa, bb), np.degrees(np.arctan2(bb, aa))))
else:
    A = np.c_[X, Y, np.ones_like(X)]
    pe = np.linalg.lstsq(A, E, rcond=None)[0]; pn = np.linalg.lstsq(A, N, rcond=None)[0]
    mat = [pe[0], pe[1], pn[0], pn[1], pe[2], pn[2]]
    pred_E, pred_N = A @ pe, A @ pn
res = np.hypot(E - pred_E, N - pred_N)
for pid, r in zip(df.point_id, res): print("  %-8s residual %.2f m" % (pid, r))
rmse = float(np.sqrt((res**2).mean())); print("RMSE = %.2f m over %d points (max %.2f m)" % (rmse, len(df), res.max()))

gp = os.path.join(ROOT, "qgis", "campus-data.gpkg")
out_gpkg = os.path.join(a.outdir, "qgis", "campus-data-georeferenced.gpkg")
gj_dir = os.path.join(a.outdir, "geojson_wgs84"); os.makedirs(gj_dir, exist_ok=True); os.makedirs(os.path.dirname(out_gpkg), exist_ok=True)
if os.path.exists(out_gpkg): os.remove(out_gpkg)
for lname, gtype in pyogrio.list_layers(gp):
    g = pyogrio.read_dataframe(gp, layer=lname)
    if gtype in ("Unknown", None) or len(g) == 0 or g.geometry.isna().all():
        pyogrio.write_dataframe(g, out_gpkg, layer=lname, driver="GPKG", geometry_type=(gtype if gtype != "Unknown" else "Unknown")); continue
    g["geometry"] = g.geometry.apply(lambda s: affinity.affine_transform(s, mat))
    g = g.set_crs(32628, allow_override=True)
    for c in ("verification_status",):
        if c in g: g[c] = g[c].where(g[c] != "unverified", "georeferenced_unverified_in_field")
    pyogrio.write_dataframe(g, out_gpkg, layer=lname, driver="GPKG", geometry_type=gtype)
    g.to_crs(4326).to_file(os.path.join(gj_dir, lname + ".geojson"), driver="GeoJSON")
print("Wrote", out_gpkg, "and", gj_dir)
print("Remember: RMSE tells you how well the control points agree with each other, not whether every drawn feature is in the right place. Verify features against imagery/field checks.")
