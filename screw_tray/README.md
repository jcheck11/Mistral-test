# Stackable Screw Tray for Chromebook Repair

One tray per repair step; trays stack vertically. Designed in FreeCAD 1.0 (Parametric PartDesign feature tree).

## Dimensions (mm)

| Feature | Size |
|---|---|
| Footprint (basket) | 75 × 75 (2.95 in — under the 3 in / 76.2 mm limit) |
| Total height | 18 |
| Screw cavity | 71 × 71, 8 deep |
| Wall / floor thickness | 2 / 2 |
| Stacking pedestal (underside) | 70 × 70 × 8 |
| Stacking clearance | 0.5 per side |
| Stack pitch (height added per extra tray) | 10 |

## How stacking works

The pedestal on the underside of each tray fits into the screw cavity of the tray
below (0.5 mm clearance per side). Pedestal height equals cavity depth, so the
upper tray's floor lands exactly on the lower tray's rim. A boolean check in
`build_screw_tray.py` confirms zero overlap between stacked trays.

## Files

- `ScrewTray.FCStd` — editable FreeCAD model (Pedestal / Basket / Cavity features)
- `ScrewTray.stl` — print-ready mesh
- `ScrewTray.step` — CAD exchange
- `build_screw_tray.py` — generator script (`freecadcmd build_screw_tray.py`)

## Printing (FDM)

- Print as oriented (pedestal on the bed); no supports needed — max overhang is a 2.5 mm rim.
- Use normal infill settings; solid regions in the model are infilled by the slicer.
