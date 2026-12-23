# Stackable Screw Tray for Chromebook Repair

Nine compartments isolate the screws for each repair step. Trays stack vertically
without any parts entering the compartments below.
Designed in FreeCAD 1.0 (parametric PartDesign feature tree).

## Dimensions (mm)

| Feature | Size |
|---|---|
| Footprint (basket) | 75 × 75 (2.95 in — under the 3 in / 76.2 mm limit) |
| Total height | 10 |
| Compartments | 9 (3 × 3), each 22 × 22, 8 deep |
| Dividers | 2.5 thick |
| Wall / floor thickness | 2 / 2 |
| Underside | Flat, with no intruding posts or pedestal |
| Stack pitch (height added per extra tray) | 10 |

## How stacking works

Each tray has a flat underside. When stacked, the upper tray rests on the lower
tray's rim, so nothing enters the lower compartments and screws can remain inside
below the rim. Unstack the trays to access lower levels. The generator script
checks stacking with representative screws in all nine compartments.

## Files

- `ScrewTray.FCStd` — editable FreeCAD model (basket, cavity, and four dividers)
- `ScrewTray.stl` — print-ready mesh
- `ScrewTray.step` — CAD exchange
- `build_screw_tray.py` — generator script (`freecadcmd build_screw_tray.py`)

## Printing (FDM)

- Print with the flat underside on the bed; no supports or bridges are required.
- Use normal infill settings; solid regions in the model are infilled by the slicer.
