"""Renders previews/campus_map.png (digitized vectors, local metres) and previews/overlay_check.png (vectors on the source image)."""
import os, sys
import geopandas as gpd, pyogrio
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Patch
from matplotlib.lines import Line2D
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from campus_source import *
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
gp = os.path.join(ROOT, "qgis", "campus-data.gpkg")
L = lambda n: pyogrio.read_dataframe(gp, layer=n)
bnd, bld, sa, rd, pw, nd, fac, qr = [L(n) for n in ["campus_boundary","buildings","site_areas","outdoor_roads","outdoor_pathways","intersections","facilities","qr_checkpoints"]]

fig, ax = plt.subplots(figsize=(15, 11.2), dpi=130)
ax.set_facecolor("#f6f5ef")
bnd.boundary.plot(ax=ax, color="#d9822b", linestyle="--", linewidth=1.6)
cols = {"parking": "#b9c6d6", "sports": "#e9b98f", "open_space": "#cfe0c3"}
for r in sa.itertuples():
    gpd.GeoSeries([r.geometry]).plot(ax=ax, color=cols.get(r.area_type, "#ddd"), edgecolor="#7a8a7a", linewidth=0.6, alpha=0.9)
rd.plot(ax=ax, color="#9aa3ad", linewidth=14, alpha=0.55, capstyle="butt")
bld.plot(ax=ax, color="#b9b3ad", edgecolor="#4a4642", linewidth=1.1)
pw.plot(ax=ax, color="#2f9e44", linewidth=2.6)
nd.plot(ax=ax, color="#ffd43b", edgecolor="black", markersize=55, zorder=5)
qr.plot(ax=ax, color="#7048e8", marker="s", markersize=60, zorder=6)
fac.plot(ax=ax, color="#d6336c", marker="D", markersize=45, zorder=6)
for r in bld.itertuples():
    c = r.geometry.centroid
    has = isinstance(r.label_on_source, str)
    lab = r.label_on_source.replace(" (", "\n(") if has else r.building_id
    ax.annotate(lab, (c.x, c.y), ha="center", va="center", fontsize=6.3 if has else 5.5, fontweight="bold" if has else "normal")
for r in nd.itertuples(): ax.annotate(r.node_id.replace("INT-", "N"), (r.geometry.x+1.0, r.geometry.y+1.0), fontsize=6.5)
for r in fac.itertuples(): ax.annotate(r.facility_name + " (" + r.legend_no + ")", (r.geometry.x+1.2, r.geometry.y-2.2), fontsize=6, color="#a61e4d")
for r in rd.itertuples():
    pt = r.geometry.interpolate(0.18, normalized=True)
    ax.annotate(r.road_name, (pt.x, pt.y-4), fontsize=7, color="#555", style="italic", ha="center")
ax.set_aspect("equal"); ax.grid(True, color="#dcdcd4", linewidth=0.4)
ax.set_xlabel("Local drawing X (m)  -  NOT georeferenced"); ax.set_ylabel("Local drawing Y (m)")
ax.set_title("Limkokwing University of Creative Technology, Sierra Leone - digitized site layout (PRELIMINARY)", fontsize=12, fontweight="bold")
ax.text(0.01, 0.01, "Digitized from a site-layout image. Local metres at a provisional 0.138 m/px. Not georeferenced, not field verified.\nNo latitude/longitude values exist yet. Do not use for real-world navigation.",
        transform=ax.transAxes, fontsize=8, color="#b02a2a", va="bottom", bbox=dict(fc="white", ec="#b02a2a", alpha=0.85))
x0, y0 = ax.get_xlim()[0] + 6, ax.get_ylim()[0] + 20
ax.plot([x0, x0+20], [y0, y0], color="black", linewidth=3); ax.text(x0+10, y0+1.5, "20 m (provisional)", ha="center", fontsize=7)
ax.annotate("N", xy=(0.96, 0.95), xytext=(0.96, 0.88), xycoords="axes fraction", ha="center", fontsize=11, fontweight="bold", arrowprops=dict(arrowstyle="-|>", color="black"))
ax.text(0.96, 0.84, "(from source arrow)", transform=ax.transAxes, ha="center", fontsize=5.5)
leg = [Patch(fc="#b9b3ad", ec="#4a4642", label="Buildings (14)"), Patch(fc="#b9c6d6", label="Parking"), Patch(fc="#cfe0c3", label="Open space"), Patch(fc="#e9b98f", label="Sports"),
       Line2D([], [], color="#9aa3ad", lw=8, alpha=0.6, label="Roads"), Line2D([], [], color="#2f9e44", lw=2.6, label="Pedestrian paths"),
       Line2D([], [], marker="o", color="w", mfc="#ffd43b", mec="k", ms=8, label="Network nodes"), Line2D([], [], marker="s", color="w", mfc="#7048e8", ms=8, label="Proposed QR checkpoints"),
       Line2D([], [], marker="D", color="w", mfc="#d6336c", ms=7, label="Located facilities"), Line2D([], [], color="#d9822b", ls="--", label="Visual site extent")]
ax.legend(handles=leg, loc="upper left", fontsize=7, framealpha=0.9)
plt.tight_layout(); plt.savefig(os.path.join(ROOT, "previews", "campus_map.png")); plt.close()

# overlay check on the source image
im = Image.open(os.path.join(ROOT, "source", "original_campus_layout.jpg")).convert("RGBA")
ov = Image.new("RGBA", im.size, (0,0,0,0)); d = ImageDraw.Draw(ov)
for b in BUILDINGS: d.polygon(b[3], outline=(255,0,0,255), fill=(255,0,0,55))
for a in SITE_AREAS: d.polygon(a[3], outline=(0,120,255,255), fill=(0,120,255,35))
d.polygon(BOUNDARY, outline=(255,140,0,255))
for r in ROADS: d.line(r[3], fill=(150,0,200,255), width=3)
for p in PATHS: d.line(p[2], fill=(0,200,0,255), width=3)
for k,(x,y,_) in NODES.items(): d.ellipse([x-4,y-4,x+4,y+4], fill=(255,255,0,255), outline=(0,0,0,255)); d.text((x+6,y-12), k, fill=(0,0,0,255))
Image.alpha_composite(im, ov).convert("RGB").save(os.path.join(ROOT, "previews", "overlay_check.png"))
print("previews written")
