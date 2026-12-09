"""
Hand-digitized source geometry for the Limkokwing Sierra Leone site layout.

ALL coordinates here are IMAGE PIXELS (x right, y down) read off
source/original_campus_layout.jpg (1152 x 864 px).  They are NOT geographic
coordinates.  build_gis.py converts them to local drawing metres.

Scale: the scale bar spans x=76..221 px (145 px) and is labelled 0..20 m, so
0.138 m/px.  The bar's intermediate labels (0,1,2,15,20) are not evenly spaced,
so this scale is PROVISIONAL (see validation_report.md).
"""
IMG_W, IMG_H = 1152, 864
SCALE_BAR_PX = (76.0, 221.0)      # start, end x of the bar
SCALE_BAR_M = 20.0
M_PER_PX = SCALE_BAR_M / (SCALE_BAR_PX[1] - SCALE_BAR_PX[0])

# confidence: high / medium / low  (how well the drawn outline is readable in the image)
BUILDINGS = [
  # id, code, name(as drawn), poly(px), confidence, notes
  ("BLD-A","A","Block A",[(872,344),(957,364),(966,442),(902,452)],"medium",
   "Eastern segment of the large south-east building. Division from Block B inferred from faint line + label."),
  ("BLD-B","B","Block B",[(755,366),(872,344),(902,452),(790,473)],"medium",
   "Middle segment of the large south-east building."),
  ("BLD-C-S","C","Block C (south-east building, western segment)",[(652,385),(755,366),(790,473),(675,495)],"medium",
   "Second structure labelled 'Block C'. Distinct from the standalone Block C at the north of the site."),
  ("BLD-C-N","C","Block C (north building)",[(677,176),(805,150),(820,222),(690,250)],"high",
   "Standalone building at north of site labelled 'Block C'."),
  ("BLD-D","D","Block D",[(427,518),(583,477),(612,527),(443,572)],"high",""),
  ("BLD-E-NE","E","Block E (north-east building)",[(402,424),(574,380),(589,432),(427,474)],"high",
   "One of two structures labelled 'Block E'."),
  ("BLD-E-W","E","Block E (west building)",[(347,436),(395,426),(430,570),(380,585)],"high",
   "Second structure labelled 'Block E' (long north-south building)."),
  ("BLD-U01",None,"Unlabelled structure (north-west of Block C north)",[(650,203),(676,197),(688,243),(663,250)],"low","No label on source."),
  ("BLD-U02",None,"Unlabelled structure (courtyard, south of Block C north)",[(702,318),(745,312),(748,348),(706,352)],"medium","No label on source."),
  ("BLD-U03",None,"Unlabelled structure (north of volleyball court)",[(530,303),(556,297),(573,346),(546,356)],"medium","No label on source."),
  ("BLD-U04",None,"Unlabelled structure (west lawn)",[(436,362),(478,368),(476,390),(438,385)],"medium","No label on source."),
  ("BLD-U05",None,"Unlabelled structure (north-east)",[(913,232),(936,226),(941,258),(919,266)],"medium","No label on source."),
  ("BLD-U06",None,"Unlabelled structure (east side)",[(926,304),(946,300),(947,322),(927,326)],"medium","No label on source."),
  ("BLD-U07",None,"Unlabelled small structure (south-east corner)",[(976,446),(991,444),(992,462),(977,464)],"low",
   "No label on source. Location might correspond to a legend item such as Guard House; NOT assumed."),
]

SITE_AREAS = [
  # id, type, name, poly, confidence, notes
  ("AREA-PARK-SW","parking","Parking area (south-west, unlabelled on map)",[(90,597),(272,566),(278,598),(235,650),(112,686),(84,680)],"medium",
   "Legend lists '6 - Parking Area' but the numeral 6 on the map sits on the green field to the west of Block E, not on this paved parking lot."),
  ("AREA-PARK-NE","parking","Parking area (north-east)",[(828,150),(946,148),(950,213),(880,216),(828,200)],"low","Hatched grey area with bay markings; no label."),
  ("AREA-VOLLEY","sports","Volleyball court (numeral 7)",[(295,545),(348,538),(352,583),(300,588)],"high","Legend '7 - Volleyball Court'."),
  ("AREA-FIELD-W","open_space","West green field (numeral 6 located here)",[(180,520),(330,470),(395,440),(380,585),(300,588),(200,600)],"low","Open green space; the numeral 6 is printed here."),
  ("AREA-GARDEN","open_space","Central garden / courtyard north of large building",[(690,255),(805,235),(930,290),(925,330),(760,348),(700,320)],"low","Landscaped open space with lawn, trees and paved plaza."),
]

BOUNDARY = [(640,140),(955,140),(996,480),(600,596),(300,652),(82,702),(85,598),(590,258)]   # approximate visual extent
BOUNDARY_NOTE = "Drawn along visible site edges (road edge, fence line, green-field diagonal). The source has no explicit boundary line."

ROADS = [
  ("ROAD-001","Regent Road / Hill Station Road","primary",[(20,765),(300,705),(565,652),(800,602),(1010,548)],"medium"),
  ("ROAD-002","East access road (unnamed)","secondary",[(970,150),(989,300),(999,450),(1008,540)],"low"),
]

# pedestrian paths: id, name, points, surface/notes, confidence
PATHS = [
  ("PATH-001","West promenade (north)",[(640,172),(645,262)],"medium","Light paved strip along west side of north-south spine."),
  ("PATH-002","West promenade (middle)",[(645,262),(646,385)],"medium",""),
  ("PATH-003","West promenade (south)",[(646,385),(628,553)],"medium","Paved strip between Block D and the large building."),
  ("PATH-004","Front sidewalk (Regent Road side)",[(390,612),(628,553)],"medium","Pavement with bollards along Regent Road frontage."),
  ("PATH-005","Garden link (west to plaza)",[(645,262),(700,258),(765,285),(805,280)],"low","Light-grey garden path; continuity inferred from lawn outlines."),
  ("PATH-006","Plaza to east strip",[(805,280),(880,292),(925,296)],"low","Orange/tan paving; continuity inferred."),
]

NODES = {  # id: (px, py, kind)
  "N01":(640,172,"endpoint"),
  "N02":(645,262,"junction"),
  "N03":(646,385,"bend"),
  "N04":(628,553,"junction"),
  "N05":(390,612,"endpoint"),
  "N06":(805,280,"junction"),
  "N07":(925,296,"endpoint"),
}
# edges: path id -> (from node, to node)
EDGE_NODES = {
  "PATH-001":("N01","N02"),
  "PATH-002":("N02","N03"),
  "PATH-003":("N03","N04"),
  "PATH-004":("N05","N04"),
  "PATH-005":("N02","N06"),
  "PATH-006":("N06","N07"),
}

# facilities that have a visible numeral on the map: id, legend no., name, px point, confidence, notes
FACILITIES = [
  ("FAC-002","2","Printing Shop",(676,370),"medium","Numeral 2 printed on a small box north of the large building."),
  ("FAC-003","3","Students Toilet",(702,364),"medium","Numeral 3 printed on a small box north of the large building."),
  ("FAC-006","6","Parking Area (numeral location)",(311,512),"low","Numeral sits on the west green field, not on the parking lot. See validation report."),
  ("FAC-007","7","Volleyball Court",(322,565),"high","Numeral 7 printed on the court."),
]
