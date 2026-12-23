import os

import FreeCAD as App
import Part

OUT_DIR = os.path.dirname(os.path.abspath(__file__))

W = 75.0
WALL = 2.0
FLOOR = 2.0
CAVITY_DEPTH = 8.0
CLEARANCE = 0.5
DIVIDER = 2.5
COUNT = 3
PED_H = CAVITY_DEPTH
CAVITY = W - 2 * WALL
PED = CAVITY - 2 * CLEARANCE
COMPARTMENT = (CAVITY - (COUNT - 1) * DIVIDER) / COUNT
POST = COMPARTMENT - 2 * CLEARANCE
SLOT = DIVIDER + 2 * CLEARANCE
TOTAL_H = PED_H + FLOOR + CAVITY_DEPTH
OVERLAP = 0.5

assert abs(PED - (COUNT * POST + (COUNT - 1) * SLOT)) < 1e-9

CAVITY_MIN = -CAVITY / 2
CAVITY_FLOOR = PED_H + FLOOR
PED_MIN = -PED / 2
COMPARTMENT_MINS = [
    CAVITY_MIN + i * (COMPARTMENT + DIVIDER) for i in range(COUNT)
]
COMPARTMENT_CENTERS = [m + COMPARTMENT / 2 for m in COMPARTMENT_MINS]
DIVIDER_MINS = [m + COMPARTMENT for m in COMPARTMENT_MINS[:-1]]
DIVIDER_CENTERS = [d + DIVIDER / 2 for d in DIVIDER_MINS]

EXPECTED_VOLUME = (
    W**2 * (FLOOR + CAVITY_DEPTH)
    - COUNT**2 * COMPARTMENT**2 * CAVITY_DEPTH
    + COUNT**2 * POST**2 * PED_H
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


def slot_box(x, y, dx, dy):
    return part_box(x, y, -1.0, dx, dy, PED_H + 1.0)


doc = App.newDocument("ScrewTray")
body = None
feature = None
mode = "PartDesign"
try:
    body = doc.addObject("PartDesign::Body", "Body")

    ped = body.newObject("PartDesign::AdditiveBox", "Pedestal")
    set_box(ped, PED_MIN, PED_MIN, 0, PED, PED, PED_H)

    basket = body.newObject("PartDesign::AdditiveBox", "Basket")
    set_box(basket, -W / 2, -W / 2, PED_H, W, W, FLOOR + CAVITY_DEPTH)

    cav = body.newObject("PartDesign::SubtractiveBox", "Cavity")
    set_box(
        cav,
        CAVITY_MIN,
        CAVITY_MIN,
        CAVITY_FLOOR,
        CAVITY,
        CAVITY,
        CAVITY_DEPTH + 1.0,
    )

    for i, d in enumerate(DIVIDER_MINS, 1):
        div_x = body.newObject("PartDesign::AdditiveBox", "DividerX%d" % i)
        set_box(
            div_x,
            d,
            CAVITY_MIN - OVERLAP,
            CAVITY_FLOOR - OVERLAP,
            DIVIDER,
            CAVITY + 2 * OVERLAP,
            CAVITY_DEPTH + OVERLAP,
        )
        div_y = body.newObject("PartDesign::AdditiveBox", "DividerY%d" % i)
        set_box(
            div_y,
            CAVITY_MIN - OVERLAP,
            d,
            CAVITY_FLOOR - OVERLAP,
            CAVITY + 2 * OVERLAP,
            DIVIDER,
            CAVITY_DEPTH + OVERLAP,
        )

    for i, d in enumerate(DIVIDER_MINS, 1):
        s = d - CLEARANCE
        slot_x = body.newObject("PartDesign::SubtractiveBox", "PedestalSlotX%d" % i)
        set_box(slot_x, s, PED_MIN - 1.0, -1.0, SLOT, PED + 2.0, PED_H + 1.0)
        slot_y = body.newObject("PartDesign::SubtractiveBox", "PedestalSlotY%d" % i)
        set_box(slot_y, PED_MIN - 1.0, s, -1.0, PED + 2.0, SLOT, PED_H + 1.0)

    doc.recompute()
    shape = body.Shape
    if shape.isNull() or abs(shape.Volume - EXPECTED_VOLUME) > 1.0:
        raise RuntimeError("unexpected volume: %s" % shape.Volume)
    feature = body
except Exception as exc:
    print("PartDesign failed (%s); falling back to Part booleans" % exc)
    if body is not None:
        doc.removeObject("Body")
    shape = part_box(PED_MIN, PED_MIN, 0, PED, PED, PED_H).fuse(
        part_box(-W / 2, -W / 2, PED_H, W, W, FLOOR + CAVITY_DEPTH)
    )
    shape = shape.cut(
        part_box(
            CAVITY_MIN,
            CAVITY_MIN,
            CAVITY_FLOOR,
            CAVITY,
            CAVITY,
            CAVITY_DEPTH + 1.0,
        )
    )
    for d in DIVIDER_MINS:
        shape = shape.fuse(
            divider_box(
                d,
                CAVITY_MIN - OVERLAP,
                CAVITY_FLOOR - OVERLAP,
                DIVIDER,
                CAVITY + 2 * OVERLAP,
            )
        )
        shape = shape.fuse(
            divider_box(
                CAVITY_MIN - OVERLAP,
                d,
                CAVITY_FLOOR - OVERLAP,
                CAVITY + 2 * OVERLAP,
                DIVIDER,
            )
        )
    for d in DIVIDER_MINS:
        s = d - CLEARANCE
        shape = shape.cut(slot_box(s, PED_MIN - 1.0, SLOT, PED + 2.0))
        shape = shape.cut(slot_box(PED_MIN - 1.0, s, PED + 2.0, SLOT))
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

mid_cavity_z = CAVITY_FLOOR + CAVITY_DEPTH / 2
for x in COMPARTMENT_CENTERS:
    for y in COMPARTMENT_CENTERS:
        if shape.isInside(App.Vector(x, y, mid_cavity_z), 1e-6, True):
            raise RuntimeError("compartment is not open at %.3f, %.3f" % (x, y))

for x in COMPARTMENT_CENTERS:
    for y in COMPARTMENT_CENTERS:
        if not shape.isInside(App.Vector(x, y, PED_H / 2), 1e-6, True):
            raise RuntimeError("stacking post is missing at %.3f, %.3f" % (x, y))

for c in DIVIDER_CENTERS:
    if not shape.isInside(App.Vector(c, 0, mid_cavity_z), 1e-6, True):
        raise RuntimeError("divider is missing at x=%.3f" % c)
    if not shape.isInside(App.Vector(0, c, mid_cavity_z), 1e-6, True):
        raise RuntimeError("divider is missing at y=%.3f" % c)
    if shape.isInside(App.Vector(c, 0, PED_H / 2), 1e-6, True):
        raise RuntimeError("pedestal slot is blocked at x=%.3f" % c)
    if shape.isInside(App.Vector(0, c, PED_H / 2), 1e-6, True):
        raise RuntimeError("pedestal slot is blocked at y=%.3f" % c)

print("Compartment, divider, post, and slot checks: passed")

upper = shape.copy()
upper.translate(App.Vector(0, 0, CAVITY_FLOOR))
common = shape.common(upper)
print("Stack overlap volume: %.6f mm^3" % common.Volume)
if common.Volume > 1e-6:
    raise RuntimeError("stacking clearance verification failed")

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
