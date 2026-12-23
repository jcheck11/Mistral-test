#!/usr/bin/env python3
"""Render a preview PNG of the dock with the screwdriver shown translucent.

Requires: numpy, manifold3d, pillow
Usage:    python3 preview.py  -> writes preview.png next to this file
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

import dock as model

WIDTH, HEIGHT = 1400, 1000


def triangles(manifold):
    mesh = manifold.to_mesh()
    verts = np.asarray(mesh.vert_properties[:, :3], dtype=np.float64)
    tris = np.asarray(mesh.tri_verts, dtype=np.int64)
    return verts[tris]


def render():
    dock_tris = triangles(model.build_dock())
    tool_tris = triangles(model.tool_cylinder())
    all_tris = np.concatenate([dock_tris, tool_tris])

    target = np.array([0.0, 10.0, 120.0])
    eye = target + np.array([350.0, -500.0, 320.0])
    forward = (target - eye)
    forward /= np.linalg.norm(forward)
    right = np.cross(forward, np.array([0.0, 0.0, 1.0]))
    right /= np.linalg.norm(right)
    up = np.cross(right, forward)

    center = (all_tris.reshape(-1, 3).max(axis=0)
              + all_tris.reshape(-1, 3).min(axis=0)) / 2
    rel = all_tris - center
    sx = rel @ right
    sy = rel @ up
    span_x = max(sx.max() - sx.min(), 1.0)
    span_y = max(sy.max() - sy.min(), 1.0)
    scale = min((WIDTH - 120) / span_x, (HEIGHT - 120) / span_y)

    def project(tris):
        r = tris - center
        px = WIDTH / 2 + (r @ right) * scale
        py = HEIGHT / 2 - (r @ up) * scale
        depth = (r @ forward).mean(axis=1)
        return np.stack([px, py], axis=-1), depth

    light = np.array([-0.4, -0.6, 1.0])
    light /= np.linalg.norm(light)

    image = Image.new("RGBA", (WIDTH, HEIGHT), (250, 250, 252, 255))
    draw = ImageDraw.Draw(image)

    # Opaque dock first (painter's algorithm), then the tool as a translucent
    # x-ray overlay so the fit inside the tube stays readable.
    for tris, base_color, alpha in (
        (dock_tris, (96, 125, 139), 255),
        (tool_tris, (239, 108, 72), 70),
    ):
        points, depth = project(tris)
        normals = np.cross(tris[:, 1] - tris[:, 0], tris[:, 2] - tris[:, 0])
        norms = np.linalg.norm(normals, axis=1)
        normals = normals / np.maximum(norms[:, None], 1e-12)
        shade = 0.35 + 0.65 * np.abs(normals @ light)
        order = np.argsort(-depth)
        for i in order:
            color = tuple(int(min(255, c * shade[i])) for c in base_color) \
                + (alpha,)
            draw.polygon([tuple(p) for p in points[i]], fill=color)

    draw.text((20, 16), "Weighted desk dock for ED-630PH1 screwdriver "
                        "(tool shown translucent)", fill=(40, 40, 40, 255))
    out = Path(__file__).resolve().parent / "preview.png"
    image.convert("RGB").save(out)
    print(f"Wrote {out.name}")


if __name__ == "__main__":
    render()
