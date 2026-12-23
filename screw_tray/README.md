# Stackable Screw Tray for Chromebook Repair

Nine compartments isolate the screws for each repair step. Trays stack vertically.
Designed in FreeCAD 1.0 (parametric PartDesign feature tree).

## Dimensions (mm)

| Feature | Size |
|---|---|
| Footprint (basket) | 75 × 75 (2.95 in — under the 3 in / 76.2 mm limit) |
| Total height | 18 |
| Compartments | 9 (3 × 3), each 22 × 22, 8 deep |
| Dividers | 2.5 thick |
| Wall / floor thickness | 2 / 2 |
| Underside stacking posts | 9 posts, each 21 × 21 × 8 |
| Pedestal slots | 3.5 wide |
| Stacking clearance | 0.5 per side |
| Stack pitch (height added per extra tray) | 10 |

## How stacking works

The nine posts on the underside of each tray enter the nine compartments of the
tray below. Slots between the posts clear the dividers, with 0.5 mm clearance
per side. Post height equals compartment depth, so the upper tray's floor lands
exactly on the lower tray's rim. A boolean check in `build_screw_tray.py`
confirms zero overlap between stacked trays.

## Files

- `ScrewTray.FCStd` — editable FreeCAD model (basket, cavity, four dividers, and four pedestal slots)
- `ScrewTray.stl` — print-ready mesh
- `ScrewTray.step` — CAD exchange
- `build_screw_tray.py` — generator script (`freecadcmd build_screw_tray.py`)

## Printing (FDM)

- Print as oriented (stacking posts on the bed); no supports needed — maximum bridge/overhang is 3.5 mm.
- Use normal infill settings; solid regions in the model are infilled by the slicer.
