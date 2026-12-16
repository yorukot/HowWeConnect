"""Models the hard drive at the size it has in the statistical arrangements.

A hundred or two hundred of them are on screen at once, each between 20 and 130 pixels
wide, so every triangle has to show. The pressed cover keeps its traced outline and its
height, and is laid out for the cover textures of the full model; the casting is a plain
wall for the strip baked by bake_stack.py; the screws are modelled, because their glints
are what makes the metal read as metal. Nothing here carries a texture of its own.

Writes .work/assets/hdd-unit.glb with three levels, each split by the material that
draws it, and a closed block that stands in for the drive in the shadow map.
Run:  .venv/bin/python scripts/assets/build_hdd_unit.py
"""

import sys

import numpy as np
import shapely

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import build_hdd as full  # noqa: E402
import forge as f  # noqa: E402

LENGTH, WIDTH, HEIGHT = full.LENGTH, full.WIDTH, full.HEIGHT
AROUND = 2 * (LENGTH + WIDTH)
RIM = 16.83  # top edge of the cover's folded rim, where the pressed sheet begins
FRONT, REAR = 5.1, 6.2  # the casting is cut away under both ends

# Contour heights of the cover, outline tolerance, corner segments, screw segments.
LEVELS = {
    "high": ([16.3, 17.0, 18.3, 19.45, 19.83], 0.2, 4, 10),
    "medium": ([16.95, 19.4], 0.45, 2, 7),
    "low": ([18.2], 1.6, 1, 4),
}


def cover(name, plan, h, outline, label, levels, tolerance, mat):
    """The pressed sheet. Its relief lives in the normal map; the triangles carry its shape."""
    extra = [label.buffer(-0.12).simplify(tolerance).exterior] if name == "high" else []
    pts, tris, z = f.surface(plan, np.minimum(h, full.PAD), outline.simplify(tolerance / 2), levels, tolerance, extra)
    pts = np.asarray(pts)
    if name == "high":
        z = np.where(shapely.contains_xy(label, pts[:, 0], pts[:, 1]), HEIGHT, z)
    if name == "low":  # one contour: push its two sides apart to keep the plateau flat
        z = np.where(z > 17.6, full.PLATEAU, RIM)
    uv = np.column_stack([pts[:, 1] / WIDTH, 1 - pts[:, 0] / LENGTH])
    up = np.tile([0, 0, 1], (len(pts), 1))
    return f.mesh_object(f"unit-{name}-cover", np.column_stack([pts, z]), f.orient(tris, pts, 1), mat, uv, up)


def wall(name, segments, mat):
    """The casting as one band around the drive, unrolled the way the side strip was baked."""
    r, inset = 3.0, 0.25
    x0, x1, y0, y1 = inset, LENGTH - inset, inset, WIDTH - inset
    corners = [(x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90)]
    ring = []  # (x, y, normal angle)
    for i, (cx, cy, a0) in enumerate(corners):
        for a in np.linspace(a0, a0 + 90, segments + 1):
            t = np.radians(a)
            ring.append((cx + r * np.cos(t), cy + r * np.sin(t), t))
        # Steps in the lower edge, on the long sides only.
        if i in (0, 2):
            s = -1 if i == 0 else 1
            cuts = (19.9, 137.7) if i == 0 else (137.7, 19.9)
            y = y0 if i == 0 else y1
            ring += [(x, y, np.radians(90 * s)) for x in cuts for _ in range(2)]
    verts, normals, uv, faces = [], [], [], []

    def along(x, y, t):
        """Distance around the drive, counter-clockwise from the rear corner of the −Y side."""
        c, s = np.cos(t), np.sin(t)
        if abs(s) >= abs(c) - 1e-9:
            return x if s < 0 else LENGTH + WIDTH + (LENGTH - x)
        return LENGTH + y if c > 0 else 2 * LENGTH + WIDTH + (WIDTH - y)

    def foot(x, after):
        if x > 137.7 or (x == 137.7 and after > 137.7):
            return FRONT
        if x < 19.9 or (x == 19.9 and after < 19.9):
            return REAR
        return 0.0

    n = len(ring)
    for i in range(n):
        (xa, ya, ta), (xb, yb, tb) = ring[i], ring[(i + 1) % n]
        if np.hypot(xa - xb, ya - yb) < 1e-6:
            continue
        mid = np.array([xa + xb, ya + yb]) / 2
        tm = np.angle(np.exp(1j * ta) + np.exp(1j * tb))
        z = foot(mid[0], mid[0])
        base = len(verts)
        ua, ub = along(xa, ya, tm), along(xb, yb, tm)
        for (x, y, t, u) in ((xa, ya, ta, ua), (xb, yb, tb, ub)):
            for zz in (z, RIM):
                verts.append((x, y, zz))
                normals.append((np.cos(t), np.sin(t), 0))
                uv.append((u / AROUND, 1 - np.clip(zz / HEIGHT, 0.0, 0.838)))
        faces.append((base, base + 2, base + 3, base + 1))
    return f.mesh_object(f"unit-{name}-side", verts, faces, mat, uv, normals)


def screws(name, segments, palette):
    """Six cover screws with a dark drive recess; flat discs where they are a few pixels."""
    parts = []
    for x, y in full.COVER_SCREWS:
        z = full.FLANGE - full.DIP + (1.15 if name != "low" else 1.1)
        x, y = np.clip(x, 3.4, LENGTH - 3.4), np.clip(y, 3.4, WIDTH - 3.4)
        if name == "high":
            head = f.lathe("s", [(0, 1.15), (2.2, 1.15), (2.7, 0.7), (2.7, 0)], None, (x, y, z - 1.15), segments)
            parts.append(palette.paint(head, "screw"))
        else:
            a = np.arange(segments) * 2 * np.pi / segments + np.pi / 4
            ring = [(x + 2.7 * np.cos(t), y + 2.7 * np.sin(t), z) for t in a]
            up = [(0, 0, 1)] * segments
            parts.append(palette.paint(f.mesh_object("s", ring, [tuple(range(segments))], None, None, up), "screw"))
        if name != "low":
            m = 6 if name == "high" else 4
            a = np.arange(m) * 2 * np.pi / m
            ring = [(x + 1.15 * np.cos(t), y + 1.15 * np.sin(t), z + 0.03) for t in a]
            hole = f.mesh_object("h", ring, [tuple(range(m))], None, None, [(0, 0, 1)] * m)
            parts.append(palette.paint(hole, "shadow"))
    # The underside, only to close the shape.
    b = f.mesh_object("b", [(3, 3, 5), (3, WIDTH - 3, 5), (LENGTH - 3, WIDTH - 3, 5), (LENGTH - 3, 3, 5)], [(0, 1, 2, 3)], None)
    parts.append(palette.paint(b, "casting"))
    return f.join(f"unit-{name}-parts", parts)


def caster(palette):
    """What the light sees: slightly smaller than the drive, so it never shades its own cover."""
    e = 0.9
    x0, x1, y0, y1, c = e, LENGTH - e, e, WIDTH - e, 2.4
    ring = [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]
    body = f.prism("unit-caster", shapely.Polygon(ring), 0.6, RIM - 1.0, None)
    crest = full.dense(full.CREST).simplify(1.6)
    top = f.prism("top", crest, RIM - 1.2, full.PLATEAU - 0.9, None)
    return palette.paint(f.join("unit-caster", [body, top]), "casting")


def main():
    f.reset()
    palette = f.Palette("unit", {"casting": ((36, 37, 39), 0.46, 0.0), "screw": ((204, 203, 198), 0.26, 1.0), "shadow": ((24, 24, 25), 0.7, 0.0)})
    # Stand-ins so that the texture coordinates survive packing; the actor brings the real maps.
    sheet = f.material("cover", base=f.image("unit-cover-stand-in", np.full((4, 4, 3), 196, np.uint8)))
    strip = f.material("side", base=f.image("unit-side-stand-in", np.full((4, 4, 3), 60, np.uint8)))
    plan, h, outline, label, _ = full.cover_fields()
    out = []
    for name, (levels, tolerance, corner, segments) in LEVELS.items():
        out.append(cover(name, plan, h, outline, label, levels, tolerance, sheet))
        out.append(wall(name, corner, strip))
        out.append(screws(name, segments, palette))
    out.append(caster(palette))
    f.export(f.WORK / "hdd-unit.glb", out, (LENGTH / 2, WIDTH / 2, 0))


if __name__ == "__main__":
    main()
