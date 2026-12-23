import os

import FreeCAD as App
import Part

OUT_DIR = os.path.dirname(os.path.abspath(__file__))

W = 75.0
PLATE_T = 6.0
BODY = 70.0
WALL = 2.0
CAVITY = BODY - 2 * WALL
CAVITY_DEPTH = 8.0
LIP_H = 4.0
GROOVE_DEPTH = 4.0
CLEARANCE = 0.5
DIVIDER = 3.0
COUNT = 3
OVERLAP = 0.5
SCREW_RADIUS = 3.0
SCREW_HEIGHT = 6.0

RIM = PLATE_T + CAVITY_DEPTH
TOTAL_H = RIM + LIP_H
GROOVE_OUTER = BODY + 2 * CLEARANCE
GROOVE_INNER = CAVITY - 2 * CLEARANCE
GROOVE_WIDTH = (GROOVE_OUTER - GROOVE_INNER) / 2
GROOVE_CENTER = (GROOVE_OUTER + GROOVE_INNER) / 4
COMPARTMENT = (CAVITY - (COUNT - 1) * DIVIDER) / COUNT

CAVITY_MIN = -CAVITY / 2
COMPARTMENT_MINS = [
    CAVITY_MIN + i * (COMPARTMENT + DIVIDER) for i in range(COUNT)
]
COMPARTMENT_CENTERS = [m + COMPARTMENT / 2 for m in COMPARTMENT_MINS]
DIVIDER_MINS = [m + COMPARTMENT for m in COMPARTMENT_MINS[:-1]]
DIVIDER_CENTERS = [d + DIVIDER / 2 for d in DIVIDER_MINS]
GROOVE_CENTERS = [-GROOVE_CENTER, GROOVE_CENTER]
LIP_PROBE = (BODY / 2 + CAVITY / 2) / 2

EXPECTED_VOLUME = (
    W**2 * PLATE_T
    - (GROOVE_OUTER**2 - GROOVE_INNER**2) * GROOVE_DEPTH
    + (BODY**2 - CAVITY**2) * (CAVITY_DEPTH + LIP_H)
    + CAVITY**2 * CAVITY_DEPTH
    - COUNT**2 * COMPARTMENT**2 * CAVITY_DEPTH
)


def set_box(obj, x, y, z, dx, dy, dz):
    obj.Length = dx
    obj.Width = dy
    obj.Height = dz
    obj.Placement.Base = App.Vector(x, y, z)


def part_box(x, y, z, dx, dy, dz):
    return Part.makeBox(dx, dy, dz, App.Vector(x, y, z))


def divider_box(x, y, z, dx, dy):
    return part_box(x, y, z, dx, dy, CAVITY_DEPTH + OVERLAP)


def groove_box(x, y, dx, dy):
    return part_box(x, y, -1.0, dx, dy, GROOVE_DEPTH + 1.0)


doc = App.newDocument("ScrewTray")
body = None
feature = None
mode = "PartDesign"
try:
    body = doc.addObject("PartDesign::Body", "Body")

    bottom = body.newObject("PartDesign::AdditiveBox", "BottomPlate")
    set_box(bottom, -W / 2, -W / 2, 0, W, W, PLATE_T)

    main_body = body.newObject("PartDesign::AdditiveBox", "MainBody")
    set_box(
        main_body,
        -BODY / 2,
        -BODY / 2,
        PLATE_T - OVERLAP,
        BODY,
        BODY,
        CAVITY_DEPTH + LIP_H + OVERLAP,
    )

    cav = body.newObject("PartDesign::SubtractiveBox", "Cavity")
    set_box(
        cav,
        CAVITY_MIN,
        CAVITY_MIN,
        PLATE_T,
        CAVITY,
        CAVITY,
        CAVITY_DEPTH + LIP_H + 1.0,
    )

    for i, d in enumerate(DIVIDER_MINS, 1):
        div_x = body.newObject("PartDesign::AdditiveBox", "DividerX%d" % i)
        set_box(
            div_x,
            d,
            CAVITY_MIN - OVERLAP,
            PLATE_T - OVERLAP,
            DIVIDER,
            CAVITY + 2 * OVERLAP,
            CAVITY_DEPTH + OVERLAP,
        )
        div_y = body.newObject("PartDesign::AdditiveBox", "DividerY%d" % i)
        set_box(
            div_y,
            CAVITY_MIN - OVERLAP,
            d,
            PLATE_T - OVERLAP,
            CAVITY + 2 * OVERLAP,
            DIVIDER,
            CAVITY_DEPTH + OVERLAP,
        )

    for i, c in enumerate(GROOVE_CENTERS, 1):
        groove_x = body.newObject("PartDesign::SubtractiveBox", "GrooveX%d" % i)
        set_box(
            groove_x,
            -GROOVE_OUTER / 2,
            c - GROOVE_WIDTH / 2,
            -1.0,
            GROOVE_OUTER,
            GROOVE_WIDTH,
            GROOVE_DEPTH + 1.0,
        )
        groove_y = body.newObject("PartDesign::SubtractiveBox", "GrooveY%d" % i)
        set_box(
            groove_y,
            c - GROOVE_WIDTH / 2,
            -GROOVE_OUTER / 2,
            -1.0,
            GROOVE_WIDTH,
            GROOVE_OUTER,
            GROOVE_DEPTH + 1.0,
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
    shape = part_box(-W / 2, -W / 2, 0, W, W, PLATE_T).fuse(
        part_box(
            -BODY / 2,
            -BODY / 2,
            PLATE_T - OVERLAP,
            BODY,
            BODY,
            CAVITY_DEPTH + LIP_H + OVERLAP,
        )
    )
    shape = shape.cut(
        part_box(
            CAVITY_MIN,
            CAVITY_MIN,
            PLATE_T,
            CAVITY,
            CAVITY,
            CAVITY_DEPTH + LIP_H + 1.0,
        )
    )
    for d in DIVIDER_MINS:
        shape = shape.fuse(
            divider_box(
                d,
                CAVITY_MIN - OVERLAP,
                PLATE_T - OVERLAP,
                DIVIDER,
                CAVITY + 2 * OVERLAP,
            )
        )
        shape = shape.fuse(
            divider_box(
                CAVITY_MIN - OVERLAP,
                d,
                PLATE_T - OVERLAP,
                CAVITY + 2 * OVERLAP,
                DIVIDER,
            )
        )
    for c in GROOVE_CENTERS:
        shape = shape.cut(
            groove_box(
                -GROOVE_OUTER / 2,
                c - GROOVE_WIDTH / 2,
                GROOVE_OUTER,
                GROOVE_WIDTH,
            )
        )
        shape = shape.cut(
            groove_box(
                c - GROOVE_WIDTH / 2,
                -GROOVE_OUTER / 2,
                GROOVE_WIDTH,
                GROOVE_OUTER,
            )
        )
    shape = shape.removeSplitter()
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
print(
    "Compartments: %d, each %.3f x %.3f x %.3f mm"
    % (COUNT**2, COMPARTMENT, COMPARTMENT, CAVITY_DEPTH)
)

if bb.XMax - bb.XMin > 76.2 or abs(shape.Volume - EXPECTED_VOLUME) > 1.0:
    raise RuntimeError("geometry verification failed")

mid_cavity_z = PLATE_T + CAVITY_DEPTH / 2
for x in COMPARTMENT_CENTERS:
    for y in COMPARTMENT_CENTERS:
        if shape.isInside(App.Vector(x, y, mid_cavity_z), 1e-6, True):
            raise RuntimeError("compartment is not open at %.3f, %.3f" % (x, y))
        if not shape.isInside(App.Vector(x, y, PLATE_T / 2), 1e-6, True):
            raise RuntimeError("compartment floor is missing at %.3f, %.3f" % (x, y))

for c in DIVIDER_CENTERS:
    if not shape.isInside(App.Vector(c, 0, mid_cavity_z), 1e-6, True):
        raise RuntimeError("divider is missing at x=%.3f" % c)
    if not shape.isInside(App.Vector(0, c, mid_cavity_z), 1e-6, True):
        raise RuntimeError("divider is missing at y=%.3f" % c)

if not shape.isInside(App.Vector(LIP_PROBE, 0, RIM + LIP_H / 2), 1e-6, True):
    raise RuntimeError("nesting lip is missing")
if shape.isInside(App.Vector(LIP_PROBE, 0, GROOVE_DEPTH / 2), 1e-6, True):
    raise RuntimeError("underside groove is blocked")
if not shape.isInside(
    App.Vector(LIP_PROBE, 0, GROOVE_DEPTH + (PLATE_T - GROOVE_DEPTH) / 2),
    1e-6,
    True,
):
    raise RuntimeError("groove membrane is missing")

print("Compartment, divider, lip, and groove checks: passed")

if PLATE_T + SCREW_HEIGHT >= RIM:
    raise RuntimeError("representative screws extend above the rim")

screws = [
    Part.makeCylinder(
        SCREW_RADIUS, SCREW_HEIGHT, App.Vector(x, y, PLATE_T)
    )
    for x in COMPARTMENT_CENTERS
    for y in COMPARTMENT_CENTERS
]
lower_screw_overlap = sum(shape.common(screw).Volume for screw in screws)

upper = shape.copy()
upper.translate(App.Vector(0, 0, RIM))
stack_overlap = shape.common(upper).Volume
upper_screw_overlap = sum(upper.common(screw).Volume for screw in screws)

print("Stack overlap volume: %.6f mm^3" % stack_overlap)
print("Screw/lower-tray overlap volume: %.6f mm^3" % lower_screw_overlap)
print("Screw/upper-tray overlap volume: %.6f mm^3" % upper_screw_overlap)
if max(stack_overlap, lower_screw_overlap, upper_screw_overlap) > 1e-6:
    raise RuntimeError("nested stacking with screws verification failed")
print("Nested stacking with screws in all 9 compartments: passed")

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
