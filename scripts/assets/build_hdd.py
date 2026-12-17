"""Models the 3.5-inch hard drive.

Dimensions follow research/storage-devices/README.md: overall size from the Seagate data
sheet, hole and connector positions from the product manual and the Serial ATA
specification, outlines traced from manual Rev. H, Figure 6.

Frame: X from the rear (connector) edge, Y across, Z up from the base. Millimetres.
Run:  .venv/bin/python scripts/assets/build_hdd.py
"""

import sys

import numpy as np
import shapely
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter, gaussian_filter1d

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import forge as f  # noqa: E402

LENGTH, WIDTH, HEIGHT = 146.99, 101.6, 19.99
CASTING_TOP, FLANGE, PLATEAU, PAD = 15.73, 16.83, 19.73, 19.93
DIP = 1.02  # wells around the cover screws, down to just above the casting
PX = 2048 / LENGTH
RNG = np.random.default_rng(128)

# ── Outlines traced from the manual ────────────────────────────────────────────
FOOT = [(142.8, 20.6), (140.4, 16.3), (130.3, 6.1), (127.1, 4.2), (123.5, 3.3), (90.7, 3.5), (80.7, 5.7), (70.6, 10.4), (67.8, 10.9), (64.1, 9.9), (59.7, 4.8), (56.2, 3.3), (25.6, 3.3), (19.6, 4.7), (13.0, 10.9), (10.9, 18.0), (10.9, 85.6), (13.0, 91.3), (18.0, 96.7), (22.2, 98.7), (56.1, 98.7), (59.6, 97.1), (64.0, 91.8), (67.7, 90.7), (78.3, 95.1), (93.3, 98.3), (103.8, 98.3), (115.3, 96.0), (123.8, 91.9), (132.7, 84.3), (139.2, 74.6), (143.1, 61.1), (143.3, 24.3)]
CREST = [(139.1, 19.8), (129.0, 9.2), (124.1, 6.6), (91.0, 6.7), (77.3, 10.4), (68.6, 14.1), (61.8, 12.1), (57.3, 7.0), (55.3, 6.4), (23.8, 6.6), (19.5, 8.6), (15.1, 13.5), (14.0, 18.0), (14.0, 84.3), (16.2, 90.4), (22.6, 95.6), (55.6, 95.6), (59.8, 91.5), (67.6, 87.5), (79.5, 92.2), (93.5, 95.2), (106.0, 94.9), (120.8, 90.0), (133.8, 77.7), (139.6, 63.2), (140.2, 24.3)]
LABEL = [(28.1, 21.4), (29.7, 18.1), (34.5, 15.9), (117.3, 16.0), (125.8, 22.1), (133.0, 32.8), (133.5, 68.9), (130.6, 73.3), (127.2, 74.3), (40.3, 74.3), (36.9, 72.9), (29.5, 65.6), (28.1, 61.5)]
PCB = [(7.7, 22.7), (8.1, 22.2), (33.8, 22.1), (66.0, 60.0), (66.0, 96.7), (65.4, 97.0), (46.1, 97.0), (44.0, 94.7), (41.7, 93.9), (39.3, 94.3), (37.1, 96.7), (36.5, 97.0), (8.2, 97.0), (7.7, 96.3)]
COVER_SCREWS = [(5.6, 5.6), (5.6, 96.0), (67.8, 3.8), (67.8, 97.8), (141.0, 5.6), (141.0, 96.0)]
PCB_SCREWS = [(14.6, 34.1), (30.9, 34.1), (56.6, 60.2), (17.2, 94.6), (63.4, 94.0)]
BOTTOM_HOLES = [(41.28, 3.18), (41.28, 98.43), (85.73, 3.18), (85.73, 98.43)]
SIDE_HOLES = [28.50, 70.11, 130.10]
SIDE_PADS = [(20.2, 31.6), (67.1, 73.2), (118.1, 133.2)]
MOTOR = (95.8, 50.8)
PIVOT = (41.3, 64.8)


def dense(points, sigma=2.4):
    """Traced vertices sit on fair curves: resample the outline finely, then smooth along it."""
    ring = shapely.Polygon(points).exterior
    n = int(ring.length / 0.2)
    pts = shapely.get_coordinates(ring.interpolate(np.arange(n) / n, True))
    return shapely.Polygon(gaussian_filter1d(pts, sigma / 0.2, axis=0, mode="wrap"))


def font(kind, size):
    path = {
        "sans": "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
        "mono": "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff",
        "serif": "@fontsource/frank-ruhl-libre/files/frank-ruhl-libre-latin-400-normal.woff2",
    }[kind]
    return ImageFont.truetype(str(f.FONTS / path), size)


def layer(mode="L", fill=0, ss=2):
    """A drawing in plan view, `ss` times the texture resolution. Image x is Y, image y is X."""
    im = Image.new(mode, (round(WIDTH * PX) * ss, 2048 * ss), fill)
    return im, ImageDraw.Draw(im), PX * ss


def shrink(im):
    return np.asarray(im.resize((round(WIDTH * PX), 2048), Image.LANCZOS))


# ── Cover ──────────────────────────────────────────────────────────────────────
def cover_fields():
    plan = f.Plan(LENGTH, WIDTH, PX)
    foot, crest, label = dense(FOOT), dense(CREST), dense(LABEL, 1.5)
    outline = shapely.Polygon([(0.7, 6.6), (6.2, 0.7), (140.4, 0.7), (145.9, 6.6), (145.9, 95.0), (140.4, 100.9), (6.2, 100.9), (0.7, 95.0)])
    outline = f.rounded(outline, 0.8)

    h = np.full(plan.shape, FLANGE)
    corners = shapely.union_all([f.rect(x0, y0, x0 + 12.2, y0 + 12.2, 1) for x0 in (-3, 137.8) for y0 in (-3, 92.4)])
    wells = shapely.union_all([f.circle(x, y, 4.5).union(f.rect(x - 4.5, min(y, o), x + 4.5, max(y, o))) for x, y, o in ((67.8, 3.8, -4), (67.8, 97.8, 106))])
    h -= DIP * f.ramp(plan.distance(corners), 1.5)
    h -= DIP * f.ramp(plan.distance(wells), 1.3)
    notch = f.rect(-3, 20.2, 7.2, 29.4, 0.8)
    h -= DIP * f.ramp(plan.distance(notch), 2.0)
    h += 0.7 * f.ramp(plan.distance(f.circle(4.3, 24.8, 1.35)), 0.4)
    tab = f.rect(142.6, 76.9, 150, 80.3, 0.4)
    h -= DIP * f.ramp(plan.distance(tab), 0.6)

    # Shoulder between the two traced outlines, with rounded bends at both ends.
    d_foot, d_crest = plan.distance(foot), plan.distance(crest)
    t = np.clip(-d_foot / np.maximum(-d_foot + np.maximum(d_crest, 0), 1e-6), 0, 1)
    t = np.where(d_foot > 0, 0, np.where(d_crest < 0, 1, t))
    h = h + (PLATEAU - FLANGE) * t * t * (3 - 2 * t)

    pad = f.rounded(label.buffer(1.3).union(f.circle(*PIVOT, 12.5).intersection(f.rect(27, 50, 60, 90))), 0.9)
    h += (PAD - PLATEAU) * f.ramp(plan.distance(pad), 0.9)

    angles = np.radians(np.linspace(86, 168, 40))
    fan = [(PIVOT[0] + 24.3 * np.cos(a), PIVOT[1] + 24.3 * np.sin(a)) for a in angles]
    fan += [(PIVOT[0] + 13.6 * np.cos(a), PIVOT[1] + 13.6 * np.sin(a)) for a in angles[::-1]]
    fan = f.rounded(shapely.Polygon(fan), 2.0)
    d = plan.distance(fan)
    h += 0.35 * np.exp(-(((d - 0.9) / 0.8) ** 2)) - 1.25 * f.ramp(d + 0.7, 1.7)

    ribs = [((4.9, 11.9), (11.9, 4.9)), ((141.6, 11.9), (134.6, 4.9)), ((4.9, 89.7), (11.9, 96.7)), ((141.6, 89.7), (134.6, 96.7))]
    slots = np.min([plan.line_distance(shapely.LineString(r)) for r in ribs], axis=0)
    h -= 0.75 * f.ramp(slots - 0.55, 0.5)
    d_edge = -plan.distance(outline)
    h -= 0.45 * (1 - np.sqrt(np.clip(1 - np.clip(1 - d_edge / 0.5, 0, 1) ** 2, 0, 1)))
    return plan, h, outline, label, slots


def barcode(draw, x, y, w, h, seed):
    rng = np.random.default_rng(seed)
    end = x + w
    while x < end:
        bar = rng.choice([1, 1, 2, 3]) * 1.7
        draw.rectangle([x, y, min(x + bar, end), y + h], fill=0)
        x += bar + rng.choice([1, 1, 2]) * 1.9


def label_art(label):
    """Original artwork. Only facts about the device class, no maker's marks."""
    im, d, k = layer("L", 255, 2)
    ink = 22

    def text(y, x, s, kind, mm, anchor="la", fill=ink, weight=None):
        ft = font(kind, round(mm * k))
        if weight and kind == "sans":
            ft.set_variation_by_axes([weight])
        d.text((y * k, x * k), s, font=ft, fill=fill, anchor=anchor)

    left, right = 20.2, 70.0
    text(left, 33.2, "1 TB", "sans", 9.4, weight=620)
    text(left, 45.2, "Hard disk drive", "sans", 3.0, weight=560)
    text(left, 49.2, "3.5-inch  ·  SATA 6 Gb/s  ·  7200 r/min", "sans", 2.05, weight=430)
    d.line([left * k, 54.2 * k, right * k, 54.2 * k], fill=ink, width=round(0.16 * k))
    for i, (key, value) in enumerate((("S/N", "HWC 000 000 001"), ("MODEL", "HWC-1TB-3.5"), ("P/N", "2026-ZB-0001"))):
        x = 56.2 + i * 7.2
        text(left, x, key, "sans", 1.45, weight=600, fill=70)
        text(left + 6.6, x - 0.05, value, "mono", 1.6)
        barcode(d, left * k, (x + 2.5) * k, (26 + 4 * (i == 0)) * k, 2.9 * k, 40 + i)
    text(right, 56.2, "1 TB = 1,000,000,000,000 bytes", "mono", 1.34, "ra")
    text(right, 58.8, "LBA 1,953,525,168", "mono", 1.34, "ra")
    text(right, 61.4, "+5 V DC   +12 V DC", "mono", 1.34, "ra")
    d.line([left * k, 79.6 * k, right * k, 79.6 * k], fill=ink, width=round(0.16 * k))
    notes = [
        "Reference object for scientific illustration.",
        "One billion drives of this capacity hold one zettabyte.",
        "Height 19.99 mm   Width 101.6 mm   Depth 146.99 mm",
    ]
    for i, s in enumerate(notes):
        text(left, 82.0 + i * 2.75, s, "sans", 1.55, weight=430)
    # Connector sketch, as printed on most drives: which plug goes where.
    x, y = 104.5, 26.0
    d.rounded_rectangle([y * k, x * k, (y + 36) * k, (x + 5.2) * k], 0.6 * k, outline=ink, width=round(0.2 * k))
    for a, b in ((4.5, 12.0), (14.2, 31.0)):
        d.rectangle([(y + a) * k, (x + 1.6) * k, (y + b) * k, (x + 3.6) * k], outline=ink, width=round(0.18 * k))
    text(y + 8.2, x + 8.3, "Data", "sans", 1.6, "mm", weight=500)
    text(y + 22.6, x + 8.3, "Power", "sans", 1.6, "mm", weight=500)
    d.line([left * k, 117.6 * k, right * k, 117.6 * k], fill=ink, width=round(0.16 * k))
    text(left + 6, 120.0, "How We Connect", "serif", 4.1)
    text(right - 4, 121.4, "2026", "mono", 1.9, "ra")
    # Matrix code, random cells: a texture, not a working code.
    rng = np.random.default_rng(9)
    cell = 0.42
    for i in range(18):
        for j in range(18):
            on = rng.random() < 0.5 or i == 17 or j == 0
            if (i == 0 and j % 2) or (j == 17 and i % 2 == 0):
                on = False
            if on:
                y0, x0 = 61.2 + j * cell, 65.4 + i * cell
                d.rectangle([y0 * k, x0 * k, (y0 + cell) * k, (x0 + cell) * k], fill=ink)
    return shrink(im).astype(float) / 255


def brushed(shape, along, across):
    n = gaussian_filter(RNG.standard_normal(shape), (across, along), mode="wrap")
    return n / n.std()


def build_cover(palette):
    plan, h, outline, label, slots = cover_fields()
    grain = 0.75 * brushed(plan.shape, 110, 0.45) + 0.45 * brushed(plan.shape, 26, 0.4)
    on_label = f.ramp(plan.distance(label), 0.08)
    metal = 1 - on_label
    art = label_art(label)

    da, db = plan.slopes(h + 0.06 * f.ramp(plan.distance(label) - 0.02, 0.16))
    da += grain * 0.011 * metal
    paper = brushed(plan.shape, 2.5, 2.5) * 0.004 * on_label
    normal = f.normal_image(db + paper, -da - paper)

    ao = f.cavity(h, PX)
    stamp, d, k = layer("L", 0)
    d.text((36 * k, 2.6 * k), "HWC 20260101 01 A", font=font("mono", round(2.1 * k)), fill=170)
    d.text((62 * k, 2.6 * k), "1TB-0001", font=font("mono", round(2.1 * k)), fill=150)
    stamp = shrink(stamp) / 255

    silver = np.array([196, 197, 196], float)
    white = np.array([240, 240, 236], float)
    ink = np.array([34, 36, 38], float)
    base = silver * (1 + 0.016 * grain)[..., None]
    base = base * (1 - 0.6 * stamp[..., None] * metal[..., None])
    base *= (1 - 0.72 * f.ramp(slots - 0.45, 0.25))[..., None]
    paper_rgb = white * art[..., None] + ink * (1 - art[..., None])
    base = base * metal[..., None] + paper_rgb * on_label[..., None]
    base *= (0.55 + 0.45 * ao)[..., None]
    rough = np.clip(0.34 + 0.035 * grain, 0.2, 0.6) * metal + (0.56 - 0.1 * (1 - art)) * on_label
    orm = np.dstack([ao, rough, metal])

    mat = f.material(
        "cover",
        base=f.image("hdd-cover-base", np.uint8(np.clip(base, 0, 255))),
        normal=f.image("hdd-cover-normal", normal),
        orm=f.image("hdd-cover-orm", np.uint8(np.clip(orm * 255, 0, 255))),
    )

    levels = [15.83, 15.95, 16.2, 16.5, 16.75, 16.88, 17.2, 17.8, 18.5, 18.75, 19.2, 19.55, 19.7, 19.76, 19.9, 20.1]

    def make(tolerance, chosen, name):
        # The cover stands clear of the casting; its rim is a folded 0.5 mm sheet.
        # The label adds 0.06 mm, which brings the assembly to exactly 19.99 mm.
        sheet = label.buffer(-0.12).simplify(tolerance).exterior
        pts, tris, z = f.surface(plan, np.minimum(h, PAD), outline.simplify(tolerance / 2), chosen, tolerance, [sheet])
        pts = np.asarray(pts)
        z = np.where(plan.sample(on_label, pts) > 0.5, HEIGHT, z)
        tris = f.orient(tris, pts, 1)
        uv = np.column_stack([pts[:, 1] / WIDTH, 1 - pts[:, 0] / LENGTH])
        top = f.mesh_object(name, np.column_stack([pts, z]), tris, mat, uv, np.tile([0, 0, 1], (len(pts), 1)))
        ring = np.asarray(outline.simplify(tolerance / 2).exterior.coords)
        if shapely.LinearRing(ring).is_ccw is False:
            ring = ring[::-1]
        zr = plan.sample(h, ring)
        n = len(ring)
        verts = np.vstack([np.column_stack([ring, zr]), np.column_stack([ring, zr - 0.62])])
        faces = [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)]
        rim = f.mesh_object(name + "-rim", verts, faces, None)
        f.clean(rim)
        f.auto_smooth(rim)
        palette.paint(rim, "steel")
        return top, rim

    return make(0.03, levels, "cover"), make(0.22, [16.2, 17.1, 18.3, 19.5], "cover-mid")


# ── Underside ──────────────────────────────────────────────────────────────────
def pcb_art(pcb):
    """Solder mask with routed traces, vias and test pads, drawn on an occupancy grid."""
    im, d, k = layer("RGB", (0, 0, 0))
    relief, dr, _ = layer("L", 128)
    mask, trace, gold, silk = (22, 92, 66), (40, 122, 88), (206, 172, 98), (206, 220, 208)
    d.rectangle([0, 0, *im.size], fill=mask)
    rng = np.random.default_rng(7)
    inner = pcb.buffer(-1.4)
    shapely.prepare(inner)
    keep = shapely.union_all([f.circle(x, y, 3.6) for x, y in PCB_SCREWS])
    step = 0.42
    used = np.zeros((int(LENGTH / step) + 2, int(WIDTH / step) + 2), bool)
    dirs = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)]
    minx, miny, maxx, maxy = inner.bounds

    def free(i, j):
        p = shapely.Point(i * step, j * step)
        return not used[i, j] and inner.contains(p) and not keep.contains(p)

    for pour in ([(20, 40), (36, 42), (44, 54), (30, 58), (18, 52)], [(48, 70), (62, 70), (62, 86), (50, 84)]):
        d.polygon([(y * k, x * k) for x, y in pour], fill=(16, 78, 56))
    for _ in range(900):
        i, j = int(rng.uniform(minx, maxx) / step), int(rng.uniform(miny, maxy) / step)
        bundle = int(rng.choice([1, 1, 2, 4, 6]))
        heading = int(rng.integers(8))
        for b in range(bundle):
            side = dirs[(heading + 2) % 8]
            a, c, h = i + side[0] * b, j + side[1] * b, heading
            path = []
            turn = int(rng.integers(6, 18))
            for n in range(int(rng.integers(14, 70))):
                if not (0 < a < used.shape[0] and 0 < c < used.shape[1]) or not free(a, c):
                    break
                path.append((a, c))
                if n % turn == turn - 1:
                    h = (h + int(rng.choice([-1, 1]))) % 8
                a, c = a + dirs[h][0], c + dirs[h][1]
            if len(path) < 8:
                continue
            for p in path:
                used[p] = True
            line = [(q * step * k, p * step * k) for p, q in path]
            d.line(line, fill=trace, width=round(0.17 * k), joint="curve")
            dr.line(line, fill=150, width=round(0.2 * k), joint="curve")
            for p in (line[0], line[-1]):
                r = 0.34 * k
                d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=(96, 148, 104))
                d.ellipse([p[0] - r * 0.45, p[1] - r * 0.45, p[0] + r * 0.45, p[1] + r * 0.45], fill=(14, 40, 32))
                dr.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=160)
    metal = Image.new("L", im.size, 0)
    dm = ImageDraw.Draw(metal)

    def pad(x0, y0, x1, y1):
        for dd, c in ((d, gold), (dm, 255), (dr, 170)):
            dd.rectangle([y0 * k, x0 * k, y1 * k, x1 * k], fill=c)

    for cx, cy, n in ((24.5, 62.5, 4), (53.5, 88.0, 3)):
        d.rectangle([(cy - n * 0.72) * k, (cx - n * 0.72) * k, (cy + n * 0.72) * k, (cx + n * 0.72) * k], fill=mask)
        for a in range(n):
            for b in range(n):
                x, y = cx + (a - (n - 1) / 2) * 1.35, cy + (b - (n - 1) / 2) * 1.35
                pad(x - 0.5, y - 0.5, x + 0.5, y + 0.5)
    for row in range(2):
        for n in range(9):
            pad(58.6 + row * 2.7, 66.4 + n * 1.5, 60.3 + row * 2.7, 67.3 + n * 1.5)
    for n in range(22):
        pad(47.5, 72 + n * 0.62, 48.7, 72.3 + n * 0.62)
    for x, y in PCB_SCREWS:
        for dd, c in ((d, gold), (dm, 255), (dr, 160)):
            dd.ellipse([(y - 3.0) * k, (x - 3.0) * k, (y + 3.0) * k, (x + 3.0) * k], fill=c)
    d.text((44 * k, 11.2 * k), "HWC-PCB 0001 REV A", font=font("mono", round(1.5 * k)), fill=silk)
    d.rectangle([80 * k, 38 * k, 85 * k, 43 * k], fill=(236, 237, 232))
    cells = np.random.default_rng(3)
    for a in range(10):
        for b in range(10):
            if cells.random() < 0.5:
                d.rectangle([(80.5 + a * 0.4) * k, (38.5 + b * 0.4) * k, (80.9 + a * 0.4) * k, (38.9 + b * 0.4) * k], fill=(24, 26, 28))
    return shrink(im).astype(float), shrink(relief).astype(float) / 255, shrink(metal) / 255


def base_fields():
    plan = f.Plan(LENGTH, WIDTH, PX)
    pcb = shapely.Polygon(PCB)
    z = np.full(plan.shape, 3.0)

    def put(geom, value, width):
        nonlocal z
        w = f.ramp(plan.distance(geom), width)
        z = z * (1 - w) + value * w

    bosses = shapely.union_all([f.circle(x, y, 4.1) for x, y in BOTTOM_HOLES])
    walls = shapely.union_all([f.rect(19.9, -3, 137.7, 3.2), f.rect(19.9, 98.4, 137.7, 105), bosses])
    motor = f.circle(*MOTOR, 26.5)
    spokes = [shapely.LineString([MOTOR, (MOTOR[0] + 90 * np.cos(a), MOTOR[1] + 90 * np.sin(a))]).buffer(1.9) for a in np.radians([-112, -62, -27, 0, 27, 62, 112])]
    flex = shapely.LineString([MOTOR, (62, 60)]).buffer(8)
    pockets = f.rect(75.5, 6.4, 134.2, 95.2).difference(shapely.union_all([motor, bosses.buffer(2.4), flex, *spokes]))
    pockets = shapely.union_all([f.rounded(g, 1.8) for g in pockets.geoms if g.area > 60])
    put(pockets, 7.6, 1.8)
    put(f.circle(*MOTOR, 24), 1.5, 1.6)
    put(f.circle(*MOTOR, 19.3).difference(f.circle(*MOTOR, 18.7)), 1.9, 0.4)
    put(f.circle(*MOTOR, 6.45), 0.8, 0.5)
    put(f.circle(*MOTOR, 4.9), 1.3, 0.4)
    put(f.rounded(walls, 1.0), 0.0, 1.0)
    put(f.rect(137.7, -5, 152, 107), 5.1, 0.5)
    put(f.rect(-5, -5, 16, 107).union(f.rect(-5, -5, 19.9, 4.2)).union(f.rect(-5, 97.4, 19.9, 107)), 6.2, 0.5)
    put(f.rect(138.1, 49.5, 141.9, 95.6, 1.8), 8.6, 1.0)
    put(f.rect(2.6, 10.4, 8.4, 37.4, 2.8), 9.0, 1.2)
    put(f.circle(140.3, 19.3, 4.4), 5.35, 0.3)
    for x, y in ((5.6, 5.6), (141, 5.6), (141, 96)):
        put(f.circle(x, y, 2.5), 5.0, 0.3)
        put(f.circle(x, y, 1.35), 9, 0.3)
    for x, y in BOTTOM_HOLES:
        d = np.hypot(plan.a - x, plan.b - y)
        z = np.where(d < 2.15, np.maximum(z, np.where(d < 1.36, 5.5, (2.15 - d) * 1.0)), z)

    emboss, d, k = layer("L", 0)
    d.text((14 * k, 108 * k), "HWC 0218", font=font("mono", round(3.0 * k)), fill=255)
    cx, cy, r = 112.0, 80.5, 4.6
    for radius in (r, r * 0.5):
        d.ellipse([(cy - radius) * k, (cx - radius) * k, (cy + radius) * k, (cx + radius) * k], outline=255, width=round(0.22 * k))
    for a in np.radians(np.arange(0, 360, 30)):
        d.line([(cy + r * 0.5 * np.cos(a)) * k, (cx + r * 0.5 * np.sin(a)) * k, (cy + r * np.cos(a)) * k, (cx + r * np.sin(a)) * k], fill=255, width=round(0.22 * k))
    emboss = shrink(emboss) / 255
    return plan, z, pcb, emboss


def casting_outline():
    body = f.rect(0, 0.4, LENGTH, WIDTH - 0.4, 3.0)
    return shapely.union_all([body, *[shapely.Polygon([(a, y0), (a + 0.35, y1), (b - 0.35, y1), (b, y0)]) for a, b in SIDE_PADS for y0, y1 in ((0.5, 0.0), (WIDTH - 0.5, WIDTH))]])


def build_base(palette):
    plan, z, pcb, emboss = base_fields()
    outline = casting_outline().simplify(0.02)
    art, relief, gold = pcb_art(pcb)
    on_pcb = f.ramp(plan.distance(pcb), 0.1)

    peel = brushed(plan.shape, 1.6, 1.6)
    depth = -z  # seen from below, smaller z is closer
    da, db = plan.slopes(depth + 0.12 * emboss)
    da = da * (1 - on_pcb) + plan.slopes(relief * 0.10)[0] * on_pcb
    db = db * (1 - on_pcb) + plan.slopes(relief * 0.10)[1] * on_pcb
    da += peel * 0.02 * (1 - on_pcb)
    db += brushed(plan.shape, 1.6, 1.6) * 0.02 * (1 - on_pcb)
    ao = f.cavity(depth, PX, gain=0.3) * (1 - on_pcb) + on_pcb
    shadow = gaussian_filter(on_pcb, 1.1 * PX)
    ao *= 1 - 0.5 * shadow * (1 - on_pcb)

    black = np.array([33, 34, 36], float)
    bare = np.array([176, 176, 172], float)
    hub = f.ramp(plan.distance(f.circle(*MOTOR, 6.45).difference(f.circle(*MOTOR, 4.9))), 0.2)
    sticker = f.ramp(plan.distance(f.circle(140.3, 19.3, 4.1)), 0.15)
    centre = f.ramp(plan.distance(f.circle(*MOTOR, 4.6)), 0.15)
    shiny = np.clip(hub + sticker + centre * 0.0, 0, 1)
    base = black * (1 + 0.04 * peel)[..., None]
    base = base * (1 - centre[..., None] * 0.35)
    base = base * (1 - shiny[..., None]) + bare * shiny[..., None]
    base = base * (1 - on_pcb[..., None]) + art * on_pcb[..., None]
    base *= (0.5 + 0.5 * ao)[..., None]
    metal = np.clip(shiny * (1 - on_pcb) + gold * on_pcb, 0, 1)
    rough = 0.44 * (1 - on_pcb) + 0.4 * on_pcb
    rough = rough * (1 - metal) + 0.34 * metal
    orm = np.dstack([ao, rough, metal])
    flip = lambda a: np.ascontiguousarray(a[:, ::-1])  # noqa: E731  (as seen from below)
    mat = f.material(
        "base",
        base=f.image("hdd-base-base", flip(np.uint8(np.clip(base, 0, 255)))),
        normal=f.image("hdd-base-normal", f.normal_image(-flip(db), -flip(da))),
        orm=f.image("hdd-base-orm", flip(np.uint8(np.clip(orm * 255, 0, 255)))),
    )

    def uv_of(p):
        return np.column_stack([1 - p[:, 1] / WIDTH, 1 - p[:, 0] / LENGTH])

    def make(tolerance, levels, name):
        pts, tris, zz = f.surface(plan, z, outline.simplify(tolerance / 2), levels, tolerance)
        tris = f.orient(tris, pts, -1)
        under = f.mesh_object(name, np.column_stack([pts, zz]), tris, mat, uv_of(pts), np.tile([0, 0, -1], (len(pts), 1)))
        board = f.prism(name + "-pcb", pcb, 0.7, 1.7, mat, 0)
        me = board.data
        uv = me.uv_layers.new(name="UVMap")
        for loop in me.loops:
            uv.data[loop.index].uv = uv_of(np.array([me.vertices[loop.vertex_index].co[:]]))[0]
        return f.join(name, [under, board])

    hero = make(0.035, [0.15, 0.5, 0.95, 1.2, 1.42, 1.7, 2.2, 2.9, 3.2, 4.2, 5.0, 5.3, 5.8, 6.1, 6.5, 7.2, 7.55, 8.2, 8.8], "base")
    mid = make(0.3, [0.5, 2.2, 4.4, 5.6, 6.8], "base-mid")
    return hero, mid, outline


# ── Walls ──────────────────────────────────────────────────────────────────────
def build_walls(palette, tolerance=0.03, detail=True):
    """Side, rear and front faces as height fields, joined by rounded corner posts."""
    parts = []
    k = 14.0
    zmax = CASTING_TOP

    def panel(size, domain, field_fn, place, levels, name):
        plan = f.Plan(size, 16.0, k)
        field = field_fn(plan)
        pts, tris, d = f.surface(plan, field, domain, levels, tolerance)
        xyz = place(pts, d)
        ob = f.mesh_object(name, xyz, f.orient(tris, pts, 1), None)
        f.auto_smooth(ob, 28)
        return palette.paint(ob, "casting")

    def side_field(plan):
        pads = shapely.union_all([f.rect(a, -5, b, 25) for a, b in SIDE_PADS])
        d = 0.4 * (1 - f.ramp(plan.distance(pads), 0.5))
        scallops = shapely.union_all([
            f.rounded(shapely.Polygon([(17.6, 11.0), (3.0, 11.0), (9.5, 13.9), (15.2, 13.9)]), 0.3),
            f.rounded(shapely.Polygon([(129.4, 11.0), (144.0, 11.0), (137.5, 13.9), (131.8, 13.9)]), 0.3),
        ])
        d += 1.5 * f.ramp(plan.distance(scallops), 0.6)
        d += 0.22 * np.exp(-(((plan.b - 14.75) / 0.22) ** 2))
        for a0, a1 in ((34.5, 64.2), (76.2, 115.0)):
            d += 0.55 * f.ramp(plan.distance(f.rect(a0, 2.2, a1, 13.2, 1.2)), 0.8)
        for x in SIDE_HOLES:
            r = np.hypot(plan.a - x, plan.b - 6.35)
            d = np.where(r < 2.05, np.maximum(d, np.where(r < 1.36, 3.6, (2.05 - r) * 1.1)), d)
        return d

    low = shapely.Polygon([(3, 6.2), (19.9, 6.2), (19.9, 0), (137.7, 0), (137.7, 5.1), (143.99, 5.1), (143.99, zmax), (3, zmax)])
    levels = [0.05, 0.2, 0.36, 0.43, 0.65, 0.9, 1.1, 1.5, 1.85, 2.6, 3.4] if detail else [0.2, 1.0, 2.6]
    for y, s in ((0.0, 1), (WIDTH, -1)):
        def place(p, d, y=y, s=s):
            return np.column_stack([p[:, 0], y + s * d, p[:, 1]])
        ob = panel(LENGTH, low, side_field, place, levels, f"side{s}")
        if s < 0:
            ob.data.flip_normals()
        parts.append(ob)

    def rear_field(plan):
        d = np.zeros(plan.shape)
        for a0, a1 in ((10.5, 43.0), (58.6, 91.0)):
            d += 1.1 * f.ramp(plan.distance(f.rect(a0, 8.2, a1, 13.6, 0.8)), 0.7)
        return d + 0.22 * np.exp(-(((plan.b - 14.75) / 0.22) ** 2))

    def front_field(plan):
        d = 0.9 * f.ramp(plan.distance(f.rect(9, 6.6, 92.6, 13.4, 1.0)), 0.8)
        d -= 0.9 * f.ramp(plan.distance(f.rect(44, 5.8, 58, 14.2, 0.6)), 0.8)
        return np.maximum(d, 0) + 0.22 * np.exp(-(((plan.b - 14.75) / 0.22) ** 2))

    rear = shapely.Polygon([(3.4, 6.2), (98.2, 6.2), (98.2, zmax), (3.4, zmax)])
    front = shapely.Polygon([(3.4, 5.1), (98.2, 5.1), (98.2, zmax), (3.4, zmax)])
    lv = [0.05, 0.2, 0.45, 0.8, 1.05] if detail else [0.4]
    ob = panel(WIDTH, rear, rear_field, lambda p, d: np.column_stack([d, p[:, 0], p[:, 1]]), lv, "rear")
    ob.data.flip_normals()
    parts.append(ob)
    parts.append(panel(WIDTH, front, front_field, lambda p, d: np.column_stack([LENGTH - d, p[:, 0], p[:, 1]]), lv, "front"))

    for cx, cy, a0, zb in ((3, 3.4, 180, 6.2), (143.99, 3.4, 270, 5.1), (143.99, 98.2, 0, 5.1), (3, 98.2, 90, 6.2)):
        a = np.radians(np.linspace(a0, a0 + 90, 9 if detail else 4))
        ring = np.column_stack([cx + 3 * np.cos(a), cy + 3 * np.sin(a)])
        n = len(ring)
        verts = np.vstack([np.column_stack([ring, np.full(n, zb)]), np.column_stack([ring, np.full(n, zmax)])])
        ob = f.mesh_object("post", verts, [(i, i + 1, i + 1 + n, i + n) for i in range(n - 1)], None)
        parts.append(palette.paint(ob, "casting"))
        f.auto_smooth(ob)

    top = f.rect(0, 0.4, LENGTH, WIDTH - 0.4, 3.0)
    ledge = top.difference(f.rect(4, 4, LENGTH - 4, WIDTH - 4, 0))
    for piece, key in ((ledge, "casting"),):
        ob = f.prism("ledge", piece, zmax - 0.02, zmax, None)
        parts.append(palette.paint(ob, key))
    for x, y in ((2.9, 2.9), (2.9, 98.7), (144.1, 2.9), (144.1, 98.7)):
        sx, sy = (1 if x < 50 else -1), (1 if y < 50 else -1)
        tri = f.rounded(shapely.Polygon([(x - 2.2 * sx, y - 0.6 * sy), (x - 0.6 * sx, y - 1.9 * sy), (x + 3.4 * sx, y - 1.9 * sy), (x - 2.2 * sx, y + 3.6 * sy)]), 0.3)
        parts.append(palette.paint(f.prism("boss", tri, zmax, zmax + 0.16, None, 0.05), "bare"))
    gasket = f.rect(1.0, 1.0, LENGTH - 1.0, WIDTH - 1.0, 4).difference(f.rect(2.2, 2.2, LENGTH - 2.2, WIDTH - 2.2, 4))
    parts.append(palette.paint(f.prism("gasket", gasket, zmax, zmax + 0.05, None), "rubber"))
    return parts


# ── Fittings ───────────────────────────────────────────────────────────────────
def screw(palette, x, y, z, r=2.7, h=1.15, up=True, key="screw"):
    profile = [(0, h), (r * 0.80, h), (r * 0.93, h * 0.93), (r, h * 0.72), (r, 0)]
    ob = f.lathe("screw", profile, None, segments=28)
    t = np.linspace(0, 2 * np.pi, 60, endpoint=False)
    rad = r * (0.47 + 0.075 * np.cos(6 * t))
    drive = f.prism("drive", shapely.Polygon(np.column_stack([rad * np.cos(t), rad * np.sin(t)])), h * 0.18, h + 1, None)
    f.boolean(ob, drive)
    f.auto_smooth(ob)
    me = palette.paint(ob, key).data
    for p in me.polygons:  # the recess floor reads darker than the head
        if p.center[2] < h * 0.5 and np.hypot(*p.center[:2]) < r * 0.56:
            for li in p.loop_indices:
                me.uv_layers.active.data[li].uv = palette.uv("shadow")
    if not up:
        me.transform(__import__("mathutils").Matrix.Diagonal((1, -1, -1, 1)))
    me.transform(__import__("mathutils").Matrix.Translation((x, y, z)))
    return ob


def box(palette, key, x0, y0, z0, x1, y1, z1, bevel=0.12, segments=1):
    ob = f.prism("box", f.rect(x0, y0, x1, y1), z0, z1, None, bevel, segments)
    return palette.paint(ob, key)


def build_connector(palette):
    b = lambda *a, **k: box(palette, *a, **k)  # noqa: E731
    parts = [
        b("plastic", 5.0, 50.12, 0.45, 8.6, 92.85, 4.4),
        b("plastic", 0.0, 52.5, 4.92, 6.4, 90.7, 5.43),
        b("plastic", 5.0, 52.5, 4.2, 6.4, 90.7, 5.2),
        b("plastic", 0.05, 54.79, 2.27, 5.2, 65.20, 3.50, bevel=0.2),
        b("plastic", 0.05, 64.05, 1.25, 5.2, 65.20, 2.6, bevel=0.1),
        b("plastic", 0.05, 67.61, 2.27, 5.2, 88.18, 3.50, bevel=0.2),
        b("plastic", 0.05, 67.61, 1.25, 5.2, 68.76, 2.6, bevel=0.1),
        b("plastic", 6.8, 38.9, 0.4, 11.4, 54.0, 3.4, bevel=0.2),
        b("plastic", 6.8, 88.6, 0.4, 11.4, 97.0, 3.4, bevel=0.2),
        b("plastic", 1.2, 41.3, 0.9, 7.2, 50.0, 3.6, bevel=0.2),
    ]
    for y0, y1 in ((50.12, 53.6), (89.35, 92.85)):
        post = f.prism("post", f.rect(0, y0, 5.2, y1), 0.6, 4.3, None, 0.3, 2)
        slot = f.prism("slot", f.rect(-1, y0 + 0.9, 3.6, y1 - 0.9), 1.5, 3.4, None)
        parts.append(palette.paint(f.boolean(post, slot), "plastic"))
    long_ = {1, 4, 7}
    for n in range(7):
        y = 55.61 + n * 1.27
        tip = 0.5 if n + 1 in long_ else 1.0
        parts.append(b("gold", tip, y - 0.42, 2.16, 4.9, y + 0.42, 2.30, bevel=0.04))
    long_ = {3, 4, 5, 6, 7, 10, 12, 13}
    for n in range(15):
        y = 69.58 + n * 1.27
        tip = 0.5 if n + 1 in long_ else 1.0
        parts.append(b("gold", tip, y - 0.42, 2.16, 4.9, y + 0.42, 2.30, bevel=0.04))
    for y in (42.8, 44.8, 46.8, 48.8):
        parts.append(b("gold", 0.3, y - 0.25, 2.05, 1.6, y + 0.25, 2.55, bevel=0.06))
    return parts


def build_flex(palette):
    """Spindle motor lead: moulded clip and four contacts running to the circuit board."""
    from mathutils import Matrix

    parts = [
        box(palette, "plastic", -5.4, -4.6, 0.55, 3.2, 4.6, 1.75, 0.25, 2),
        box(palette, "plastic", 3.0, -3.5, 0.7, 13.5, 3.5, 1.6, 0.2, 2),
        box(palette, "adhesive", -7.4, -5.0, 1.15, -5.2, 5.0, 1.6, 0.2, 2),
        box(palette, "plastic", 13.2, -4.2, 0.75, 19.5, 4.2, 1.65, 0.2, 2),
    ]
    for n in range(4):
        y = (n - 1.5) * 1.55
        parts.append(box(palette, "gold", 3.8, y - 0.36, 0.56, 12.8, y + 0.36, 0.72, 0.05))
        parts.append(box(palette, "shadow", -3.6, y - 0.4, 0.50, -2.2, y + 0.4, 0.56, 0.0))
    m = Matrix.Translation((81.4, 55.8, 0)) @ Matrix.Rotation(np.radians(180 - 15.5), 4, "Z")
    for p in parts:
        p.data.transform(m)
    return parts


def main():
    f.reset()
    palette = f.Palette(
        "parts",
        {
            "casting": ((36, 37, 39), 0.46, 0.0),
            "steel": ((190, 191, 190), 0.32, 1.0),
            "screw": ((204, 203, 198), 0.26, 1.0),
            "shadow": ((24, 24, 25), 0.7, 0.0),
            "bare": ((198, 198, 194), 0.3, 1.0),
            "plastic": ((27, 28, 30), 0.5, 0.0),
            "gold": ((222, 182, 98), 0.28, 1.0),
            "rubber": ((20, 20, 21), 0.8, 0.0),
            "adhesive": ((186, 150, 158), 0.5, 0.0),
            "board": ((52, 78, 56), 0.6, 0.0),
        },
    )
    (cover, rim), (cover_mid, rim_mid) = build_cover(palette)
    base, base_mid, _ = build_base(palette)
    screws = [screw(palette, x, y, FLANGE - DIP - 0.02) for x, y in COVER_SCREWS]
    screws += [screw(palette, x, y, 0.72, 2.55, 0.62, up=False) for x, y in PCB_SCREWS]
    parts = f.join("parts", [rim, *build_walls(palette), *screws, *build_connector(palette), *build_flex(palette)])
    centre = (LENGTH / 2, WIDTH / 2, 0)

    simple = [box(palette, "plastic", 0.0, 50.12, 0.6, 8.6, 92.85, 5.2, 0), box(palette, "gold", 0.3, 55.2, 2.1, 4.9, 87.6, 2.3, 0)]
    for x, y in COVER_SCREWS:
        simple.append(palette.paint(f.lathe("s", [(0, 1.1), (2.4, 1.1), (2.7, 0.6), (2.7, 0)], None, (x, y, FLANGE - DIP), 10), "screw"))
    parts_mid = f.join("parts-mid", [rim_mid, *build_walls(palette, 0.25, False), *simple])

    cover.name, cover_mid.name = "hdd-cover", "hdd-mid-cover"
    base.name, base_mid.name = "hdd-base", "hdd-mid-base"
    parts.name, parts_mid.name = "hdd-parts", "hdd-mid-parts"
    everything = [cover, base, parts, cover_mid, base_mid, parts_mid]
    lows = [min(v.co.z for v in o.data.vertices) for o in everything]
    highs = [max(v.co.z for v in o.data.vertices) for o in everything]
    print(f"height {min(lows):.3f} to {max(highs):.3f} mm")
    f.export(f.WORK / "hdd.glb", everything, centre)


if __name__ == "__main__":
    main()
