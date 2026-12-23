# Stackable Screw Tray for Chromebook Repair

Nine compartments isolate the screws for each repair step. Trays nest vertically
with a perimeter lip and groove, preventing tipping without intruding into the
compartments below.
Designed in FreeCAD 1.0 (parametric PartDesign feature tree).

## Dimensions (mm)

| Feature | Size |
|---|---|
| Maximum footprint | 75 × 75 bottom plate (2.95 in — under the 3 in / 76.2 mm limit) |
| Total height | 18 |
| Compartments | 9 (3 × 3), each 20 × 20, 8 deep |
| Dividers | 3 thick |
| Main body / cavity | 70 × 70 / 66 × 66 |
| Bottom plate | 75 × 75 × 6 |
| Top nesting lip | 4 high; 70 × 70 outer, 66 × 66 inner |
| Underside groove | 4 deep; 71 × 71 outer, 65 × 65 inner |
| Nesting clearance | 0.5 per side |
| Stack pitch (height added per extra tray) | 14 |

## How stacking works

Each tray has a 4 mm perimeter lip on top and a matching groove underneath. When
stacked, the lower tray's lip enters the upper tray's groove, positively locating
and nesting the trays to prevent tipping. The upper tray's base remains at or above
the lower tray's rim, so screws can remain in the compartments below. The generator
script checks nested stacking with representative screws in all nine compartments.

## Files

- `ScrewTray.FCStd` — editable FreeCAD model (bottom plate, body, cavity, dividers, and underside groove)
- `ScrewTray.stl` — print-ready mesh
- `ScrewTray.step` — CAD exchange
- `build_screw_tray.py` — generator script (`freecadcmd build_screw_tray.py`)

## Printing (FDM)

- Print with the bottom plate on the bed; no supports are required. The groove leaves a 3 mm bridge.
- Use normal infill settings; solid regions in the model are infilled by the slicer.
