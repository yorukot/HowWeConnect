"""Models the 128 GB USB flash drive.

Overall size (67.3 × 21.04 × 10.14 mm, cap and loop included) from the Kingston data
sheet; connector from the USB 3.1 Legacy Connector specification, Figure 5-4; outline
scaled from the data sheet photograph. See research/storage-devices/README.md.

Frame: X from the cap tip to the loop, Y across, Z up, Z = 0 at the underside.
Run:  .venv/bin/python scripts/assets/build_usb.py
"""

import sys

import bpy
import numpy as np
import shapely
from mathutils import Matrix
from scipy.ndimage import gaussian_filter

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import forge as f  # noqa: E402

LENGTH, WIDTH, HEIGHT = 67.3, 21.04, 10.14
SEAM, BAND, LOOP = 16.6, 54.1, 55.3
MID = HEIGHT / 2
PLUG_TIP = SEAM - 11.75


def section(w, h, cw, ch, r, n=5):
    """Cross-section in (y, z): a rectangle with chamfered long edges, corners rounded by r."""
    w2, h2 = w / 2, h / 2
    poly = shapely.Polygon([(-w2, -h2 + ch), (-w2 + cw, -h2), (w2 - cw, -h2), (w2, -h2 + ch), (w2, h2 - ch), (w2 - cw, h2), (-w2 + cw, h2), (-w2, h2 - ch)])
    poly = poly.buffer(-r).buffer(r, quad_segs=n)
    ring = np.asarray(poly.exterior.coords)[:-1]
    if not shapely.LinearRing(ring).is_ccw:
        ring = ring[::-1]
    start = np.argmax(ring[:, 0] * 10 - np.abs(ring[:, 1]))
    return np.roll(ring, -start, 0)


def loft(name, stations, caps=(True, True)):
    """Skins a list of (x, section) with matching vertex counts."""
    n = len(stations[0][1])
    verts = np.vstack([np.column_stack([np.full(n, x), s[:, 0] + WIDTH / 2, s[:, 1] + MID]) for x, s in stations])
    faces = []
    for k in range(len(stations) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    if caps[0]:
        faces.append(tuple(range(n))[::-1])
    if caps[1]:
        faces.append(tuple(range((len(stations) - 1) * n, len(stations) * n)))
    ob = f.mesh_object(name, verts, faces, None)
    f.clean(ob)
    return ob


def tumble(x0, x1, w0, w1, h0, h1, r0, r1, corner=0.9, steps=5):
    """Stations of a tapered shell with rounded ends of radius r0 and r1."""
    out = []
    for i in range(steps + 1):
        a = np.pi / 2 * i / steps
        d = r0 * (1 - np.sin(a))
        out.append((x0 + r0 * (1 - np.cos(a)), d))
    for i in range(steps + 1):
        a = np.pi / 2 * i / steps
        d = r1 * (1 - np.cos(a))
        out.append((x1 - r1 * (1 - np.sin(a)), d))
    stations = []
    for x, d in out:
        t = (x - x0) / (x1 - x0)
        w, h = w0 + (w1 - w0) * t, h0 + (h1 - h0) * t
        stations.append((x, section(w - 2 * d, h - 2 * d, 2.1 - d * 0.5, 1.15 - d * 0.3, corner)))
    return stations


def grain_material():
    """Fine spark-eroded texture of moulded ABS, as a tiling normal map."""
    rng = np.random.default_rng(4)
    n = 512
    h = sum(w * gaussian_filter(rng.standard_normal((n, n)), s, mode="wrap") * s for s, w in ((1.1, 1.0), (2.4, 0.8), (5.0, 0.35)))
    h /= h.std()
    dy, dx = np.gradient(np.pad(h, 1, mode="wrap"))
    normal = f.normal_image(dx[1:-1, 1:-1] * 0.16, -dy[1:-1, 1:-1] * 0.16)
    return f.material("plastic", color=tuple((np.array([30, 31, 33]) / 255) ** 2.2), rough=0.52, normal=f.image("usb-grain", normal))


def box_project(ob, mat, period=11.0):
    me = ob.data
    layer = me.uv_layers.active or me.uv_layers.new(name="UVMap")
    for p in me.polygons:
        axis = int(np.argmax(np.abs(p.normal)))
        a, b = [(1, 2), (0, 2), (0, 1)][axis]
        for li in p.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            layer.data[li].uv = (co[a] / period, co[b] / period)
    me.materials.clear()
    me.materials.append(mat)
    return ob


def lettering(text, size, x, y, z, key, palette, rotate=0, depth=0.03, font="inter"):
    path = {
        "inter": "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
        "mono": "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff",
    }[font]
    cu = bpy.data.curves.new("t", "FONT")
    cu.font = bpy.data.fonts.load(str(f.FONTS / path))
    cu.body = text
    cu.size = size
    cu.align_x, cu.align_y = "CENTER", "CENTER"
    cu.extrude = depth
    cu.resolution_u = 3
    tmp = bpy.data.objects.new("t", cu)
    bpy.context.scene.collection.objects.link(tmp)
    me = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    ob = bpy.data.objects.new("letters", me)
    bpy.context.scene.collection.objects.link(ob)
    me.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(np.radians(rotate), 4, "Z"))
    return palette.paint(ob, key)


def build_plug(palette):
    y, parts = WIDTH / 2, []
    outer = f.rect(y - 6, MID - 2.25, y + 6, MID + 2.25, 0.64)
    inner = f.rect(y - 6 + 0.315, MID - 2.25 + 0.315, y + 6 - 0.315, MID + 2.25 - 0.315, 0.33)
    to_x = Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))  # extrude along X

    def along_x(name, poly, x0, x1, bevel=0, seg=2):
        ob = f.prism(name, poly, x0, x1, None, bevel, seg)
        ob.data.transform(to_x)
        return ob

    shell = along_x("shell", outer.difference(inner), PLUG_TIP, SEAM + 1.0, 0.09, 2)
    for side in (-1, 1):
        w = y + side * 3.0
        hole = f.prism("hole", f.rect(PLUG_TIP + 5.16, w - 1.25, PLUG_TIP + 7.16, w + 1.25, 0.12), -1, 12, None)
        f.boolean(shell, hole)
    f.auto_smooth(shell)
    parts.append(palette.paint(shell, "shell"))
    floor = MID - 2.25 + 0.315
    tongue = along_x("tongue", f.rect(y - 5.55, floor, y + 5.55, floor + 1.92), PLUG_TIP + 0.5, SEAM, 0.28, 2)
    parts.append(palette.paint(tongue, "tongue"))
    back = along_x("back", inner, PLUG_TIP + 8.65, SEAM, 0)
    parts.append(palette.paint(back, "tongue"))
    top = floor + 1.92
    for w, d0 in ((-3.5, 1.24), (3.5, 1.24), (-1.0, 2.24), (1.0, 2.24)):
        c = f.prism("contact", f.rect(PLUG_TIP + d0, y + w - 0.5, PLUG_TIP + 5.65, y + w + 0.5), top - 0.05, top + 0.06, None, 0.03, 1)
        parts.append(palette.paint(c, "gold"))
    for w in (-4, -2, 0, 2, 4):
        hump = [(PLUG_TIP + 6.97 + 0.95 * np.cos(a), top - 0.25 + 0.8 * np.sin(a)) for a in np.linspace(0, np.pi, 9)]
        c = f.prism("spring", shapely.Polygon(hump), y + w - 0.26, y + w + 0.26, None)
        c.data.transform(Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
        f.clean(c)
        f.auto_smooth(c)
        parts.append(palette.paint(c, "gold"))
    return parts


def loop_outline():
    y = WIDTH / 2
    outer = shapely.Polygon([(LOOP - 0.4, y - 5.9), (61.5, y - 5.8), (61.5, y + 5.8), (LOOP - 0.4, y + 5.9)]).union(f.circle(61.5, y, 5.8))
    hole = f.circle(61.1, y, 4.2)
    tip = shapely.Polygon([(56.2, y), (59.4, y - 3.82), (61.1, y), (59.4, y + 3.82)])
    return outer.difference(hole.union(f.rounded(tip, 0.15)))


def main():
    f.reset()
    palette = f.Palette(
        "usb-parts",
        {
            "shell": ((206, 207, 206), 0.26, 1.0),
            "tongue": ((36, 84, 160), 0.55, 0.0),
            "gold": ((226, 186, 102), 0.26, 1.0),
            "accent": ((235, 168, 44), 0.42, 0.0),
            "mark": ((96, 98, 101), 0.5, 0.0),
            "dark": ((18, 18, 20), 0.6, 0.0),
        },
    )
    plastic = grain_material()

    body = loft("body", tumble(SEAM + 0.16, BAND, WIDTH, WIDTH, HEIGHT, HEIGHT, 0.25, 0.05))
    for top in (True, False):
        panel = f.rect(18.6, WIDTH / 2 - 6.85, 52.2, WIDTH / 2 + 6.85, 3.0)
        z0, z1 = (HEIGHT - 0.5, HEIGHT + 2) if top else (-2, 0.5)
        cutter = f.prism("panel", panel, z0, z1, None, 0.45, 4)
        f.boolean(body, cutter)
    recess = f.prism("mouth", f.rect(SEAM - 1, WIDTH / 2 - 6.4, SEAM + 0.9, WIDTH / 2 + 6.4), MID - 2.65, MID + 2.65, None)
    f.boolean(body, recess)
    f.auto_smooth(body, 24)
    f.weighted(body)
    box_project(body, plastic)

    # Collar the cap slides over; visible only while the cap is off.
    collar = loft("collar", tumble(SEAM - 1.6, SEAM + 0.5, WIDTH - 2.6, WIDTH - 2.6, HEIGHT - 2.6, HEIGHT - 2.6, 0.2, 0.05, 0.7, 3))
    slot = f.prism("slot", f.rect(SEAM - 3, WIDTH / 2 - 6.05, SEAM + 0.3, WIDTH / 2 + 6.05), MID - 2.3, MID + 2.3, None)
    f.boolean(collar, slot)
    f.auto_smooth(collar, 30)
    box_project(collar, plastic)

    band = loft("band", tumble(BAND, LOOP, WIDTH, WIDTH, HEIGHT, HEIGHT, 0.05, 0.3))
    f.auto_smooth(band, 30)
    loop = f.prism("loop", loop_outline().simplify(0.02), MID - 2.1, MID + 2.1, None, 0.9, 4)
    f.auto_smooth(loop, 40)
    f.weighted(loop)
    fittings = [palette.paint(band, "accent"), palette.paint(loop, "accent")]
    fittings.append(lettering("128", 4.6, 48.2, WIDTH / 2 - 1.5, HEIGHT - 0.5, "accent", palette, 90))
    fittings.append(lettering("GB", 2.6, 48.75, WIDTH / 2 + 4.3, HEIGHT - 0.5, "accent", palette, 90))
    fittings.append(lettering("1 / 7 812 500 000", 1.9, 33.2, WIDTH / 2, HEIGHT - 0.5, "mark", palette, 180, font="mono"))
    fittings.append(lettering("128 000 000 000 bytes", 1.9, 35.2, WIDTH / 2, 0.5, "mark", palette, 0, font="mono"))
    fittings[-1].data.transform(Matrix.Translation((0, WIDTH, 1.0)) @ Matrix.Diagonal((1, -1, -1, 1)))
    parts = f.join("usb-parts", [*fittings, *build_plug(palette)])

    cap = loft("cap", tumble(0, SEAM - 0.14, 19.3, WIDTH, 9.3, HEIGHT, 0.8, 0.25))
    cavity = f.prism("cavity", f.rect(1.6, 2.2, SEAM + 2, WIDTH - 2.2, 0.6), 1.45, HEIGHT - 1.45, None)
    f.boolean(cap, cavity)
    f.auto_smooth(cap, 24)
    f.weighted(cap)
    box_project(cap, plastic)

    housing = f.join("usb-body", [body, collar])
    cap.name = "usb-cap"

    # Reduced version for long rows.
    low = loft("low", [(x, section(w, h, 2.1, 1.15, 0.01, 1)) for x, w, h in ((0, 18.6, 8.6), (0.8, 19.4, 9.4), (16.45, WIDTH, HEIGHT), (16.6, WIDTH - 0.7, HEIGHT - 0.7), (16.75, WIDTH, HEIGHT), (BAND, WIDTH, HEIGHT))])
    f.auto_smooth(low, 30)
    palette.paint(low, "dark")
    low_band = loft("lowband", [(x, section(WIDTH, HEIGHT, 2.1, 1.15, 0.01, 1)) for x in (BAND, LOOP)])
    f.auto_smooth(low_band, 30)
    coarse = loop_outline().simplify(0.25)
    low_loop = f.prism("lowloop", coarse, MID - 2.3, MID + 2.3, None)
    low_all = f.join("usb-low", [low, palette.paint(low_band, "accent"), palette.paint(low_loop, "accent")])

    everything = [housing, parts, cap, low_all]
    for ob in everything:
        co = np.array([v.co[:] for v in ob.data.vertices])
        print(ob.name, co.min(0).round(3), co.max(0).round(3))
    # Origin at the cap tip, on the centre line, at mid-thickness: the chain's zero mark.
    f.export(f.WORK / "usb.glb", everything, (0, WIDTH / 2, MID))


if __name__ == "__main__":
    main()
