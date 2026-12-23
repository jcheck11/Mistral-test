#!/usr/bin/env python3
"""Parametric 3D model of a weighted desk dock for a pen-style electric
screwdriver (designed for the Sumake ED-630PH1: 269 mm long, 41 mm grip dia).

The screwdriver stands vertically in a guided bore. Its rear end seats in a
locator recess, the power cord exits downward into an open channel that runs
out the back of the base, and a ballast pocket in the base takes weight
(steel plate, washers, lead, or dense filament) to keep the dock planted.

All dimensions are millimetres. Prints upright, base on the bed, no supports.

Requires: numpy, manifold3d  (see requirements.txt)
Usage:    python3 dock.py     -> writes screwdriver_dock.stl next to this file
"""

from pathlib import Path

import numpy as np
from manifold3d import Error, Manifold

# ---------------------------------------------------------------------------
# Parameters (edit these to fit a different tool, then re-run)
# ---------------------------------------------------------------------------
TOOL_D = 41.0            # max diameter of the screwdriver body (ED-630PH1 spec)
TOOL_L = 269.0           # overall length of the screwdriver
FIT = 0.75               # radial clearance between tool and bore
WALL = 6.5               # tube wall thickness
TUBE_TOP_Z = 160.0       # height of the guide tube above the desk
SEAT_DEPTH = 5.0         # locator recess depth for the tool's rear end

BASE_L = 130.0           # base size in X
BASE_W = 90.0            # base size in Y
BASE_H = 20.0            # base thickness
BASE_R = 10.0            # base corner radius

TAB_X = 28.0             # rear tab half-width (supports the tube)
TAB_Y0 = 40.0            # rear tab starts here (overlaps the base)
TAB_Y1 = 66.0            # rear tab back edge / cord channel exit

TOOL_X = 0.0             # tool axis position
TOOL_Y = 32.0

POCKET_X = 55.0          # ballast pocket half-width
POCKET_Y0 = -35.0        # ballast pocket front edge
POCKET_Y1 = 0.0          # ballast pocket back edge (stays clear of the tube)
POCKET_FLOOR_Z = 8.0     # pocket floor; pocket is open at the top
POCKET_R = 5.0

CORD_W = 8.0             # cord channel width
CORD_FLOOR_Z = 10.0      # cord channel floor
CHAMFER = 3.0            # 45 deg lead-in chamfer at the tube entrance

QUALITY = 96             # circle segmentation for the tube/bore

# Derived dimensions
R_BORE = TOOL_D / 2 + FIT          # 21.25 mm -> 42.5 mm bore
R_TUBE = R_BORE + WALL             # 27.75 mm
SEAT_Z = BASE_H - SEAT_DEPTH       # tool rear end rests at z = 15
TOOL_TOP_Z = SEAT_Z + TOOL_L       # tool tip at z = 284


def box(x0, x1, y0, y1, z0, z1):
    return Manifold.cube((x1 - x0, y1 - y0, z1 - z0)).translate((x0, y0, z0))


def cyl(radius, z0, z1, x=0.0, y=0.0, quality=QUALITY, radius_top=None):
    h = z1 - z0
    rt = radius if radius_top is None else radius_top
    return Manifold.cylinder(h, radius, rt, quality=quality).translate((x, y, z0))


def rounded_prism(x_half, y_center, y_half, r, z0, z1):
    """Rounded-rectangle prism via the hull of four corner cylinders."""
    corners = [
        cyl(r, z0, z1, x=sx * (x_half - r), y=y_center + sy * (y_half - r),
            quality=64)
        for sx in (-1, 1)
        for sy in (-1, 1)
    ]
    return Manifold.batch_hull(corners)


def build_dock():
    # Base slab and rear tab
    base = rounded_prism(BASE_L / 2, 0.0, BASE_W / 2, BASE_R, 0.0, BASE_H)
    base = base + box(-TAB_X, TAB_X, TAB_Y0, TAB_Y1, 0.0, BASE_H)

    # Ballast pocket, open at the top
    pocket = rounded_prism(
        POCKET_X, (POCKET_Y0 + POCKET_Y1) / 2, (POCKET_Y1 - POCKET_Y0) / 2,
        POCKET_R, POCKET_FLOOR_Z, BASE_H,
    )
    base = base - pocket

    # Locator recess for the tool's rear end
    base = base - cyl(R_BORE, SEAT_Z, BASE_H, TOOL_X, TOOL_Y)

    # Open cord channel from beneath the tool to the back edge
    base = base - box(
        TOOL_X - CORD_W / 2, TOOL_X + CORD_W / 2,
        TOOL_Y, TAB_Y1 + 1.0,
        CORD_FLOOR_Z, BASE_H,
    )

    # Guide tube (overlaps the base by 1 mm for a robust union)
    tube = cyl(R_TUBE, BASE_H - 1.0, TUBE_TOP_Z, TOOL_X, TOOL_Y)
    tube = tube - cyl(R_BORE, BASE_H - 2.0, TUBE_TOP_Z + 1.0, TOOL_X, TOOL_Y)
    dock = base + tube

    # 45 deg lead-in chamfer at the tube entrance
    dock = dock - cyl(R_BORE, TUBE_TOP_Z - CHAMFER, TUBE_TOP_Z + CHAMFER + 2.0,
                      TOOL_X, TOOL_Y, radius_top=R_BORE + CHAMFER + 2.0)
    return dock


def tool_cylinder():
    """The screwdriver envelope, used only for clearance verification."""
    return cyl(TOOL_D / 2, SEAT_Z, TOOL_TOP_Z, TOOL_X, TOOL_Y)


def write_stl(manifold, path):
    mesh = manifold.to_mesh()
    verts = np.asarray(mesh.vert_properties[:, :3], dtype=np.float32)
    tris = np.asarray(mesh.tri_verts, dtype=np.int64)
    v = verts[tris]  # (n_tri, 3, 3)
    normals = np.cross(v[:, 1] - v[:, 0], v[:, 2] - v[:, 0])
    lengths = np.linalg.norm(normals, axis=1)
    normals = normals / np.maximum(lengths[:, None], 1e-12)

    record = np.dtype([("normal", "<f4", (3,)), ("verts", "<f4", (3, 3)),
                       ("attr", "<u2")])
    data = np.zeros(len(tris), dtype=record)
    data["normal"] = normals
    data["verts"] = v
    with open(path, "wb") as f:
        f.write(b"screwdriver desk dock".ljust(80, b" "))
        f.write(np.uint32(len(tris)).tobytes())
        f.write(data.tobytes())
    return len(tris)


def main():
    dock = build_dock()
    assert dock.status() == Error.NoError, dock.status()
    assert not dock.is_empty()
    parts = dock.decompose()
    assert len(parts) == 1, f"dock must be one connected part, got {len(parts)}"

    # The tool envelope must not intersect the dock (clearance check)
    collision = dock ^ tool_cylinder()
    collision_vol = collision.volume() if not collision.is_empty() else 0.0
    assert collision_vol < 1e-4, f"tool collides with dock: {collision_vol} mm^3"

    # The tool must have something to rest on (seat floor below z = SEAT_Z)
    seat_probe = cyl(18.0, SEAT_Z - 1.5, SEAT_Z - 0.1, TOOL_X, TOOL_Y)
    seat_vol = (dock ^ seat_probe).volume()
    assert seat_vol > 100.0, f"tool seat missing: {seat_vol} mm^3"

    out = Path(__file__).resolve().parent / "screwdriver_dock.stl"
    n_tri = write_stl(dock, out)
    bb = dock.bounding_box()
    print(f"Wrote {out.name}: {n_tri} triangles")
    print(f"Bounding box (mm): x {bb[0]:.1f}..{bb[3]:.1f}, "
          f"y {bb[1]:.1f}..{bb[4]:.1f}, z {bb[2]:.1f}..{bb[5]:.1f}")
    print(f"Dock volume: {dock.volume() / 1000:.1f} cm^3 (solid)")
    print(f"Bore diameter: {2 * R_BORE:.2f} mm for a {TOOL_D:.1f} mm tool "
          f"({FIT} mm radial clearance)")
    print(f"Tool tip height when docked: {TOOL_TOP_Z:.0f} mm above the desk")
    print("Checks passed: single watertight part, no tool collision, seat present")


if __name__ == "__main__":
    main()
