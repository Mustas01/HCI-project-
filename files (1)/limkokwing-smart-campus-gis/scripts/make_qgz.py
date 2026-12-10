"""Writes qgis/limkokwing-campus.qgz (a zip holding a hand-written .qgs project).
PyQGIS was not available when this was generated, so the project was written as XML and
checked only for well-formedness and for correct layer names. Open it in QGIS and re-save."""
import os, zipfile, uuid
import xml.etree.ElementTree as ET
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EMPTY_SRS = '<spatialrefsys nativeFormat="Wkt"><wkt></wkt><proj4></proj4><srsid>0</srsid><srid>0</srid><authid></authid><description></description><projectionacronym></projectionacronym><ellipsoidacronym></ellipsoidacronym><geographicflag>false</geographicflag></spatialrefsys>'

# name, geometry, fill/stroke colour (r,g,b), size, labelled field
LAYERS = [
 ("buildings","Polygon",(185,179,173),0.4,"building_name"),
 ("site_areas","Polygon",(207,224,195),0.2,None),
 ("campus_boundary","Polygon",(217,130,43),0.5,None),
 ("restricted_areas","Polygon",(220,50,50),0.4,None),
 ("indoor_rooms","Polygon",(120,160,200),0.2,"room_name"),
 ("outdoor_roads","LineString",(154,163,173),1.6,"road_name"),
 ("outdoor_pathways","LineString",(47,158,68),0.8,"path_id"),
 ("network_edges","LineString",(30,100,200),0.5,None),
 ("indoor_corridors","LineString",(150,100,200),0.5,None),
 ("stairs_and_ramps","LineString",(200,120,40),0.6,None),
 ("intersections","Point",(255,212,59),3.0,"node_id"),
 ("network_nodes","Point",(255,160,0),2.0,None),
 ("facilities","Point",(214,51,108),3.0,"facility_name"),
 ("entrances","Point",(0,150,136),3.0,"entrance_name"),
 ("qr_checkpoints","Point",(112,72,232),3.2,"checkpoint_id"),
]
def symbol(geom, rgb, size):
    c = "%d,%d,%d,255" % rgb; dark = "40,40,40,255"
    if geom == "Polygon":
        lay = '<layer class="SimpleFill" enabled="1" locked="0" pass="0"><Option type="Map"><Option name="color" type="QString" value="%s"/><Option name="outline_color" type="QString" value="%s"/><Option name="outline_width" type="QString" value="%s"/><Option name="style" type="QString" value="solid"/></Option></layer>' % (c.replace("255", "170", 1) if False else c, dark, size); t = "fill"
    elif geom == "LineString":
        lay = '<layer class="SimpleLine" enabled="1" locked="0" pass="0"><Option type="Map"><Option name="line_color" type="QString" value="%s"/><Option name="line_width" type="QString" value="%s"/></Option></layer>' % (c, size); t = "line"
    else:
        lay = '<layer class="SimpleMarker" enabled="1" locked="0" pass="0"><Option type="Map"><Option name="color" type="QString" value="%s"/><Option name="outline_color" type="QString" value="0,0,0,255"/><Option name="size" type="QString" value="%s"/><Option name="name" type="QString" value="circle"/></Option></layer>' % (c, size); t = "marker"
    return '<renderer-v2 type="singleSymbol" forceraster="0" symbollevels="0" enableorderby="0"><symbols><symbol type="%s" name="0" alpha="1" clip_to_extent="1" force_rhr="0">%s</symbol></symbols></renderer-v2>' % (t, lay)
def labeling(field):
    if not field: return ""
    return ('<labeling type="simple"><settings calloutType="simple"><text-style fieldName="%s" fontSize="8" fontFamily="Arial" fontSizeUnit="Point" textColor="20,20,20,255" textOpacity="1" isExpression="0"/>'
            '<placement placement="1" dist="0" distUnits="MM" priority="5"/><rendering scaleVisibility="0" obstacle="1" drawLabels="1"/></settings></labeling>') % field

ids = {}
tree_items, map_items = [], []
for name, geom, rgb, size, lab in LAYERS:
    lid = "%s_%s" % (name, uuid.uuid5(uuid.NAMESPACE_DNS, name).hex[:12]); ids[name] = lid
    src = "./campus-data.gpkg|layername=" + name
    tree_items.append('<layer-tree-layer id="%s" name="%s" source="%s" providerKey="ogr" checked="Qt::Checked" expanded="0"><customproperties/></layer-tree-layer>' % (lid, name, src))
    map_items.append(
      '<maplayer type="vector" geometry="%s" hasScaleBasedVisibilityFlag="0" autoRefreshEnabled="0" labelsEnabled="%d"><id>%s</id><datasource>%s</datasource><layername>%s</layername>'
      '<srs>%s</srs><provider encoding="UTF-8">ogr</provider>%s%s<blendMode>0</blendMode><featureBlendMode>0</featureBlendMode></maplayer>'
      % ("Polygon" if geom == "Polygon" else ("Line" if geom == "LineString" else "Point"), 1 if lab else 0, lid, src, name, EMPTY_SRS, symbol(geom, rgb, size), labeling(lab)))
rid = "original_campus_layout_" + uuid.uuid5(uuid.NAMESPACE_DNS, "img").hex[:12]
tree_items.append('<layer-tree-layer id="%s" name="original_campus_layout (source image, local metres via .jgw)" source="../source/original_campus_layout.jpg" providerKey="gdal" checked="Qt::Checked" expanded="0"><customproperties/></layer-tree-layer>' % rid)
map_items.append('<maplayer type="raster" hasScaleBasedVisibilityFlag="0"><id>%s</id><datasource>../source/original_campus_layout.jpg</datasource><layername>original_campus_layout</layername><srs>%s</srs><provider>gdal</provider>'
                 '<pipe><rasterrenderer type="multibandcolor" band="1" redBand="1" greenBand="2" blueBand="3" opacity="0.75" alphaBand="-1"><rasterTransparency/></rasterrenderer></pipe></maplayer>' % (rid, EMPTY_SRS))
xml = ('<!DOCTYPE qgis PUBLIC \'http://mrcc.com/qgis.dtd\' \'SYSTEM\'>\n<qgis version="3.34.0-Prizren" projectname="Limkokwing Smart Campus GIS (preliminary, local drawing coordinates)">'
       '<homePath path=""/><title>Limkokwing Smart Campus GIS - preliminary, NOT georeferenced</title><projectCrs>%s</projectCrs>'
       '<layer-tree-group><customproperties/>%s</layer-tree-group><projectlayers>%s</projectlayers>'
       '<properties><Paths><Absolute type="bool">false</Absolute></Paths></properties></qgis>') % (EMPTY_SRS, "".join(tree_items), "".join(map_items))
ET.fromstring(xml.split("\n", 1)[1])   # well-formedness check
out = os.path.join(ROOT, "qgis", "limkokwing-campus.qgz")
with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z: z.writestr("limkokwing-campus.qgs", xml)
print("wrote", out, len(xml), "bytes xml;", len(LAYERS), "vector layers + 1 raster")
