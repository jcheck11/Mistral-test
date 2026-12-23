import os

import FreeCAD as App
import Part

OUT_DIR = "/workspace/screw_tray"
os.makedirs(OUT_DIR, exist_ok=True)

# Parameters (mm)
W = 75.0                  # basket outer width (3 in = 76.2 mm maximum)
WALL = 2.0                # wall thickness
FLOOR = 2.0               # basket floor thickness
CAVITY_DEPTH = 8.0        # screw cavity depth
CLEARANCE = 0.5           # per-side stacking clearance
PED_H = CAVITY_DEPTH      # pedestal height = cavity depth (stacking geometry)
PED = W - 2 * WALL - 2 * CLEARANCE   # 70.0 mm pedestal outer size
TOTAL_H = PED_H + FLOOR + CAVITY_DEPTH

EXPECTED_VOLUME = (
    PED**2 * PED_H
    + W**2 * (FLOOR + CAVITY_DEPTH)
    - (W - 2 * WALL) ** 2 * CAVITY_DEPTH
)

doc = App.newDocument("ScrewTray")
body = None
feature = None
mode = "PartDesign"
try:
    body = doc.addObject("PartDesign::Body", "Body")

    ped = body.newObject("PartDesign::AdditiveBox", "Pedestal")
    ped.Length = PED
    ped.Width = PED
    ped.Height = PED_H
    ped.Placement.Base = App.Vector(-PED / 2, -PED / 2, 0)

    basket = body.newObject("PartDesign::AdditiveBox", "Basket")
    basket.Length = W
    basket.Width = W
    basket.Height = FLOOR + CAVITY_DEPTH
    basket.Placement.Base = App.Vector(-W / 2, -W / 2, PED_H)

    cav = body.newObject("PartDesign::SubtractiveBox", "Cavity")
    cav.Length = W - 2 * WALL
    cav.Width = W - 2 * WALL
    cav.Height = CAVITY_DEPTH + 1.0
    cav.Placement.Base = App.Vector(
        -(W - 2 * WALL) / 2, -(W - 2 * WALL) / 2, PED_H + FLOOR
    )

    doc.recompute()
    shape = body.Shape
    if shape.isNull() or abs(shape.Volume - EXPECTED_VOLUME) > 1.0:
        raise RuntimeError("unexpected volume: %s" % shape.Volume)
    feature = body
except Exception as exc:
    print("PartDesign failed (%s); falling back to Part booleans" % exc)
    if body is not None:
        doc.removeObject("Body")
    pedestal = Part.makeBox(PED, PED, PED_H, App.Vector(-PED / 2, -PED / 2, 0))
    basket = Part.makeBox(W, W, FLOOR + CAVITY_DEPTH, App.Vector(-W / 2, -W / 2, PED_H))
    cavity = Part.makeBox(
        W - 2 * WALL,
        W - 2 * WALL,
        CAVITY_DEPTH + 1.0,
        App.Vector(-(W - 2 * WALL) / 2, -(W - 2 * WALL) / 2, PED_H + FLOOR),
    )
    shape = pedestal.fuse(basket).cut(cavity).removeSplitter()
    feature = doc.addObject("Part::Feature", "ScrewTray")
    feature.Shape = shape
    mode = "Part"

doc.recompute()
shape = feature.Shape

bb = shape.BoundBox
print("Mode: %s" % mode)
print(
    "BBox: X %.3f..%.3f  Y %.3f..%.3f  Z %.3f..%.3f"
    % (bb.XMin, bb.XMax, bb.YMin, bb.YMax, bb.ZMin, bb.ZMax)
)
print("Width: %.3f mm (limit 76.2 mm)" % (bb.XMax - bb.XMin))
print("Volume: %.1f mm^3 (expected %.1f)" % (shape.Volume, EXPECTED_VOLUME))

upper = shape.copy()
upper.translate(App.Vector(0, 0, PED_H + FLOOR))
common = shape.common(upper)
print("Stack overlap volume: %.6f mm^3" % common.Volume)

fcstd = os.path.join(OUT_DIR, "ScrewTray.FCStd")
stl = os.path.join(OUT_DIR, "ScrewTray.stl")
step = os.path.join(OUT_DIR, "ScrewTray.step")

doc.saveAs(fcstd)

exported = False
try:
    import Mesh

    Mesh.export([feature], stl)
    exported = True
except Exception as exc:
    print("Mesh.export failed: %s" % exc)
if not exported:
    shape.exportStl(stl)
shape.exportStep(step)

print("Wrote %s" % fcstd)
print("Wrote %s" % stl)
print("Wrote %s" % step)
