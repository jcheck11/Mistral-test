# Screwdriver desk dock

A 3D-printable, weighted desk dock / holster for a pen-style corded electric
screwdriver — designed for the **Sumake ED-630PH1** (269 mm long, 41 mm grip
diameter). The tool stands vertically when docked, keeps its bit clean, and
the power cord is routed out the back of the base.

![Preview](preview.png)

## Files

| File | Purpose |
| --- | --- |
| `screwdriver_dock.stl` | The part to print (millimetre units) |
| `preview.html` | Interactive WebGL preview (three.js); open it in any modern browser |
| `dock.py` | Parametric source model; edit the parameters at the top to fit a different tool and regenerate |
| `preview.py` / `preview.png` | Render of the dock with the tool shown translucent |
| `requirements.txt` | Python dependencies for regenerating the model |

## Interactive WebGL preview

Open `preview.html` in a browser — no server or build step needed. The STL is
embedded in the file, so it works straight from disk (`file://`); an internet
connection is only needed to load the three.js library from the CDN.

- Drag to orbit, scroll to zoom, right-drag to pan
- **Tool overlay** — shows/hides the translucent screwdriver envelope
- **Wireframe** — toggles wireframe on the dock
- **Auto-rotate** — turns the turntable rotation on/off
- **Reset view** — restores the initial camera

## How it works

- **Guide tube** — the screwdriver drops vertically into a 42.5 mm bore
  (0.75 mm radial clearance on the 41 mm body). The tube is 140 mm tall, so the
  tool is held plumb and cannot roll over. A 45° chamfer at the entrance makes
  insertion easy.
- **Locator seat** — the tool's rear end rests in a 5 mm deep recess, which
  positions the tool horizontally and carries its weight.
- **Cord channel** — the cord exits the rear of the tool downward into an
  8 mm wide open channel and runs out the back edge of the base, 10–20 mm
  above the desk. The channel is open-topped, so the cord can be laid in from
  above (the rear section behind the tube is easily accessible).
- **Ballast pocket** — a 110 × 35 × 12 mm pocket (open at the top) in the base
  takes weight to keep the dock planted: a steel plate or stack of washers
  (~360 g of steel), lead (~540 g), or a pouch of dense filament. The pocket
  is about 46 cm³.

## Printing

- Print `screwdriver_dock.stl` **as oriented** (base flat on the bed). All
  walls are vertical and the pocket, recess, and cord channel are open at the
  top — **no supports are needed**.
- Suggested settings: 0.4 mm nozzle, 3 perimeters, 15–20% infill. PLA or PETG
  both work; PETG is tougher if you expect rough handling.
- The solid model is ~340 cm³, but normal infill brings filament use well
  below that. Add a brim if you print tall and thin-walled tube sections
  prone to warping.
- One short (~8 mm) bridge where the cord channel passes under the rear of
  the tube; any FDM printer handles this, but enable supports there if your
  printer struggles with bridging.

## Fit and tuning

- The bore is **42.5 mm** for a **41 mm** tool. If your screwdriver is
  different, change `TOOL_D` / `TOOL_L` / `FIT` at the top of `dock.py` and
  re-run. This design assumes the tool's maximum diameter (including the rear
  cap) is 41 mm or less, so it can pass through the tube.
- If the printed bore comes out tight, increase `FIT` to 1.0 mm and
  regenerate. If it is loose and you want less play, decrease it.
- Dock footprint: 130 × 111 mm; dock height: 160 mm; tool tip sits 284 mm
  above the desk when docked.

## Regenerating the model

```bash
pip install -r requirements.txt
python3 dock.py       # writes screwdriver_dock.stl and runs geometry checks
python3 preview.py    # writes preview.png
```

`dock.py` verifies that the result is a single watertight part, that the tool
envelope does not intersect the dock, and that the tool seat is present.
