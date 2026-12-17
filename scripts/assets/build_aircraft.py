"""Models the aircraft of "Beyond the reach of cables", an invented twin-engine wide-body.

Run:  .work/with-blender.sh .venv/bin/python scripts/assets/build_aircraft.py && node scripts/assets/optimize.mjs aircraft
      .venv/bin/python scripts/assets/build_aircraft.py --layout    writes only src/lib/remote/layout/aircraft.json
"""

import json
import pathlib
import subprocess
import sys

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import flight as s  # noqa: E402

ROOT = pathlib.Path(__file__).resolve().parents[2]
LAYOUT = ROOT / "src/lib/remote/layout/aircraft.json"


def r(v, n=3):
    return np.round(np.asarray(v, float), n).tolist()


def layout():
    """Everything that other packages and the engine build against."""
    aft, fore = s.OPENING
    bays = [round(fore - k * s.PITCH, 3) for k in range(21)]
    stations = sorted(
        {*np.round(s.NOSE - s._body["s"], 3), *bays, 0.0, *[round(fore + k * s.PITCH, 3) for k in range(1, 6)]},
        reverse=True,
    )
    radome_x = -4.72
    crown = float(s.outline(radome_x)[0])
    z = s._w["z"]
    x, y, chord, twist, thick = s.wing(z)
    fans = []
    for side in (-1, 1):
        m, _ = s.engine_frame(side)
        fans.append({"at": r(s.engine_point(s.FAN_A, 0, 0, side)), "axis": r(m[:, 0], 5)})

    def antenna(name, x, height, chord, below=False, **more):
        y = float(s.outline(x)[1 if below else 0])
        return {"name": name, "at": r([x, y, 0]), "height": -height if below else height, "chord": chord, **more}

    data = {
        "about": "Invented twin-engine wide-body in cruise. Written by scripts/assets/build_aircraft.py --layout from data/raw/remote/shapes.json; do not edit by hand.",
        "frame": {
            "axes": "x forward, y up, z to starboard, metres",
            "origin": "axis of the fuselage, halfway along its length",
        },
        "length": s.NOSE - s.TAIL,
        "span": 2 * s.TIP,
        "fuselage": {
            "rule": "Section at x: two half ellipses that meet at [±half, mid]. Above mid: (z/half)² + ((y−mid)/(top−mid))² = 1, below it: (z/half)² + ((mid−y)/(mid−low))² = 1. Interpolate linearly between stations.",
            "columns": ["x", "top", "low", "half", "mid"],
            "stations": [r([x, *s.outline(x)]) for x in stations],
            "constant": [s.NOSE - s._FLAT[1], s.NOSE - s._FLAT[0]],
        },
        "cabin": {
            "floor": s.FLOOR,
            "ceiling": s.CEILING,
            "structure": 0.118,
            "lining": 0.14,
            "rule": "`structure` and `lining` are measured inwards from the outer skin. Skin, stringers, frames and insulation of this model end at `structure`. The lining and everything within it belongs to the package aircabin and starts at `lining`.",
        },
        "frames": {
            "pitch": s.PITCH,
            "one": r(s.FRAME0),
            "rule": "A frame stands at `one` and at every whole multiple of the pitch before and behind it. A window lies in the middle between two frames.",
        },
        "windows": {
            **s.WINDOW,
            "rule": "Outer opening in the skin: upright rounded rectangle, centred at height y on the skin, the same on both sides, normal to the skin.",
            "x": s.windows(),
        },
        "doors": [{"name": n, "x": x, "sill": s.FLOOR, **s.DOOR, "sides": ["port", "starboard"]} for n, x in s.DOORS],
        "opening": {
            "x": [aft, fore],
            "bays": 20,
            "frames": bays,
            "windows": [x for x in s.windows() if aft < x < fore],
            "cuts": s.CUT,
            "angles": {
                "high": r(np.degrees(s.angle_at(fore, s.CUT["high"])), 2),
                "low": r(np.degrees(s.angle_at(fore, s.CUT["low"])), 2),
                "rule": "Angle around the fuselage in degrees as in the rule of `fuselage`: 0 to starboard, 90 at the crown, 180 to port. y = mid + (top − mid)·sin, z = half·cos. The skin that comes off reaches from `low` to 180 − `low`; `shell-crown` from `high` to 180 − `high`. The cuts keep their height y along the whole stretch.",
            },
            "rule": "Stretch of the fuselage whose shell comes off, between two frames. `shell-crown` reaches from cuts.high on port over the top to cuts.high on starboard; `shell-port` and `shell-starboard` from cuts.low to cuts.high and hold the windows. Below cuts.low the fuselage stays. `inside-…` holds frames, insulation and the cut edges of its shell: it moves with it and is drawn only while the shell is off, as is the object `opening`. `opening-deck` closes the hold and `blind-starboard`, `blind-port` stand behind the windows only as long as no cabin is drawn. `passage-covers` closes the two passages of an aircraft without `radome-plate`.",
            "parts": {
                "shell-crown": {"lift": [0, 1, 0], "inside": "inside-crown"},
                "shell-port": {"lift": [0, 0, -1], "inside": "inside-port"},
                "shell-starboard": {"lift": [0, 0, 1], "inside": "inside-starboard"},
            },
        },
        "radome": {
            "at": r([radome_x, crown, 0]),
            "length": 2.44,
            "width": 1.12,
            "height": 0.391,
            "lift": [0, 1, 0],
            "rule": "`at` is the point of the skin on the crown below the middle of the radome, and the pivot of `radome` and `radome-plate`. The long axis points forward. Size: data/raw/remote/aircraft.json. Keep antenna parts 0.03 m clear of the shell.",
            "plate": {"length": 2.19, "width": 1.0, "top": 0.081},
            "openings": [
                {"name": side, "at": r([x, s.outline(x)[0] * np.sqrt(1 - (z_ / s.outline(x)[2]) ** 2), z_]), "length": 0.22, "width": 0.1, "for": use}
                for side, x, z_, use in (
                    ("starboard", PASSAGE["starboard"][0], PASSAGE["starboard"][1], "two coaxial cables, transmit and receive"),
                    ("port", PASSAGE["port"][0], -PASSAGE["port"][1], "power and control"),
                )
            ],
            "openingsRule": "Cut-outs in the plate and in the skin below it, long side forward, `at` on the outer skin.",
            "lugs": [[0.76, -0.287], [0.76, 0.287], [0, -0.404], [0, 0.404], [-0.602, -0.323], [-0.602, 0.323], [-1.058, 0]],
            "lugsRule": "[x, z] from `at`, in metres. data/raw/remote/aircraft.json, steered-antenna.",
        },
        "antennas": [
            antenna("vhf-top", 12.2, 0.34, 0.4),
            antenna("transponder-top", 20.4, 0.1, 0.16),
            antenna("navigation-1", 17.2, 0.025, 0.14),
            antenna("navigation-2", 15.8, 0.025, 0.14),
            antenna("ground-fore", 17.6, 0.198, 0.27, True, use="air to ground"),
            antenna("ground-aft", -11.3, 0.198, 0.27, True, use="air to ground"),
            antenna("distance-1", 20.6, 0.09, 0.14, True),
            antenna("distance-2", 15.0, 0.09, 0.14, True),
            antenna("vhf-belly", -13.1, 0.34, 0.4, True),
        ],
        "wing": {
            "columns": ["z", "quarter x", "quarter y", "chord", "twist°", "thickness/chord"],
            "stations": [r(q) for q in zip(z, x, y, chord, twist, thick)],
            "side": s.SIDE,
            "flex": "Vertical share of a movement of the tip: clamp((|z| − side) / (span/2 − side), 0, 1)², also per vertex in the attribute _FLEX. The shape in the file is that of steady cruise.",
        },
        "engines": {
            "fans": fans,
            "fanRadius": s.FAN_RADIUS,
            "rule": "`fan` is modelled once, its pivot in the middle of the fan and its axis along x. Draw it at both places, x turned into `axis`, and spin it about that axis. Both turn the same way: positive about `axis`, which is anticlockwise seen from the front.",
        },
    }
    LAYOUT.parent.mkdir(parents=True, exist_ok=True)
    LAYOUT.write_text(json.dumps(data, indent="\t", ensure_ascii=False) + "\n")
    subprocess.run([ROOT / "node_modules/.bin/prettier", "--write", LAYOUT], check=True, stdout=subprocess.DEVNULL)
    return data


# ── Finishes ───────────────────────────────────────────────────────────────────
# Colour as sRGB. Off-white, quiet greys and a slate tail; blue belongs to the signal.
WHITE, BELLY, SLATE, BAND = (229, 229, 225), (196, 199, 200), (66, 77, 90), (146, 154, 161)
WING, TAILPLANE, PYLON = (176, 181, 184), (186, 190, 192), (184, 188, 190)
BARE = (232, 233, 234)
PANEL = (230, 228, 223)  # the piece of skin below the antenna
# Small parts: colour, roughness, metalness.
PARTS = {
    "pane": ((26, 30, 35), 0.08, 0),
    "shade": ((206, 204, 197), 0.6, 0),
    "dark": ((15, 16, 18), 0.9, 0),
    "panel": ((62, 65, 68), 0.8, 0),
    "seal": ((40, 42, 45), 0.55, 0),
    "gap": ((104, 108, 111), 0.7, 0),
    "line": ((96, 98, 100), 0.7, 0),
    "mark": ((163, 168, 171), 0.35, 0),
    "white": (WHITE, 0.32, 0),
    "grey": (BELLY, 0.35, 0),
    "wing": (WING, 0.36, 0),
    "slate": (SLATE, 0.3, 0),
    "lining": ((226, 224, 217), 0.7, 0),
    "insulation": ((176, 172, 158), 0.75, 0),
    "primer": ((142, 150, 128), 0.6, 0),
    "edge": ((202, 205, 206), 0.35, 1),
    "metal": ((205, 207, 209), 0.26, 1),
    "duct": ((150, 154, 157), 0.5, 0),
    "acoustic": ((92, 95, 98), 0.65, 0),
    "titanium": ((152, 155, 160), 0.4, 0.85),
    "hot": ((150, 138, 128), 0.38, 1),
    "soot": ((70, 66, 63), 0.6, 1),
    "spinner": ((58, 61, 64), 0.4, 0),
    "red": ((168, 34, 28), 0.15, 0),
    "green": ((28, 130, 84), 0.15, 0),
    "lens": ((222, 226, 228), 0.1, 0),
    # The cover of the antenna and the skin round it, as they look in build_antennas.py: there a paint lies under a grain.
    "cover": ((229, 228, 223), 0.333, 0),
    "bead": ((121, 123, 123), 0.61, 0),
    "strap": ((215, 217, 218), 0.33, 1),
    "screw": ((47, 48, 52), 0.5, 0),
    "vent": ((51, 53, 54), 0.6, 0),
    "cut": ((206, 205, 201), 0.333, 0),
    "rivet": ((194, 192, 188), 0.38, 0),
}
_names = list(PARTS)


def part(name):
    """Material and place in it for a small part."""
    return "aircraft-parts", ((_names.index(name) + 0.5) / len(_names), 0.5)


R = 2.97  # turns the angle around the fuselage into metres
UP = np.pi / 2
FORE, AFT = s.OPENING[1], s.OPENING[0]
TILE = 20 * s.PITCH  # length of fuselage that the map of the skin covers before it repeats
ROWS_SKIN, ROWS_COWL, SIZE = 1536, (1544, 496), 2048
CLEAN = (0.475, 1 - 800 / 2048 * 0.49)  # a spot of the skin map without a joint


def lod(level, *values):
    return values[min(level, len(values) - 1)]


def loft(M, fn, us, vs, material, uv=None, paint=(255, 255, 255), flex=0.0, flip=False, skip=None):
    """A smooth surface over a grid of parameters, with exact normals."""
    if flip:
        vs = np.asarray(vs)[::-1]
    us, vs = np.asarray(us, float), np.asarray(vs, float)
    p, n, _ = s.surface(fn, us, vs)
    u, v = np.meshgrid(us, vs, indexing="ij")
    if isinstance(material, tuple):
        material, uv = material
    if callable(uv):
        uv = np.stack(np.broadcast_arrays(*uv(u, v)), -1).reshape(-1, 2)
    if callable(paint):
        paint = paint(u, v).reshape(-1, 3)
    if callable(flex):
        flex = flex(p).ravel()
    M.add(p, n, uv, s.quads(*u.shape, skip=skip), material, paint, flex)


def ring_strip(M, a, b, material, paint=(255, 255, 255), flex=0.0, closed=True, uv=None):
    """Joins two rings of points. Seen from the side on which `a` runs counter-clockwise around `b`."""
    if isinstance(material, tuple):
        material, uv = material
    t = np.roll(a, -1, 0) - np.roll(a, 1, 0)
    if not closed:
        t[0], t[-1] = a[1] - a[0], a[-1] - a[-2]
    n = np.cross(t, b - a)
    m = len(a)
    i = np.arange(m if closed else m - 1)
    j = (i + 1) % m
    faces = np.concatenate([np.stack([i, j, j + m], -1), np.stack([i, j + m, i + m], -1)])
    M.add(np.concatenate([a, b]), np.concatenate([n, n]), uv, faces, material, paint, flex)


def cap(M, ring, normal, material, paint=(255, 255, 255), flex=0.0, uv=None):
    """Fills a ring that has no hollows; counter-clockwise seen against `normal`."""
    if isinstance(material, tuple):
        material, uv = material
    m = len(ring)
    i = np.arange(m)
    faces = np.stack([np.full(m, m), i, (i + 1) % m], -1)
    M.add(np.vstack([ring, ring.mean(0)]), normal, uv, faces, material, paint, flex)


def box(M, lo, hi, material, frame=np.eye(3), at=(0, 0, 0), flex=0.0):
    """A plain box in a frame whose columns are its axes."""
    lo, hi = np.array(lo, float), np.array(hi, float)
    for axis in range(3):
        for side in (0, 1):
            u, v = (axis + 1) % 3, (axis + 2) % 3
            q = np.zeros((4, 3))
            q[:, axis] = (lo, hi)[side][axis]
            q[:, u] = [lo[u], hi[u], hi[u], lo[u]]
            q[:, v] = [lo[v], lo[v], hi[v], hi[v]]
            n = np.zeros(3)
            n[axis] = 1 if side else -1
            f = [[0, 1, 2], [0, 2, 3]] if side else [[0, 2, 1], [0, 3, 2]]
            M.add(q @ frame.T + at, frame @ n, material[1], f, material[0], flex=flex)


def rounded_rect(w, h, r, corner):
    """Outline around the origin, counter-clockwise, `corner` points for each corner."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4)
    out = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, 1), (-1, -1, 2), (1, -1, 3)):
        a = (a0 + np.linspace(0, 1, corner)) * np.pi / 2 if corner > 1 else np.array([(a0 + 0.5) * np.pi / 2])
        k = r if corner > 1 else r * 0.55
        out.append(np.stack([cx * (w / 2 - k) + k * np.cos(a), cy * (h / 2 - k) + k * np.sin(a)], -1))
    return np.concatenate(out)


def dense(p, step, closed=True):
    """Adds points so that no edge is longer than `step`."""
    q = np.vstack([p, p[:1]]) if closed else np.asarray(p)
    out = []
    for a, b in zip(q, q[1:]):
        k = max(1, int(np.ceil(np.linalg.norm(b - a) / step - 1e-9)))
        out += [a + (b - a) * i / k for i in range(k)]
    return np.array(out if closed else out + [q[-1]])


def on_side(x, y):
    """Points given by station and height, as station and arc of the skin map."""
    return np.stack([x, s.angle_at(x, y) * R], -1)


def skin_at(q, out=0.0):
    return s.skin(q[..., 0], q[..., 1] / R, out)


def skin_normal(q):
    e = 1e-3
    back, front = np.minimum(q[..., 0] + e, s.NOSE), np.maximum(q[..., 0] - e, s.TAIL)
    dx = s.skin(back, q[..., 1] / R) - s.skin(front, q[..., 1] / R)
    da = s.skin(q[..., 0], q[..., 1] / R + e) - s.skin(q[..., 0], q[..., 1] / R - e)
    n = np.cross(dx, da)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


# Where the cables of the antenna pass the skin below its plate: station, distance from the middle.
PASSAGE = {"starboard": (-5.16, 0.335), "port": (-5.085, 0.34)}


# The detailed antenna of build_antennas.py stands at this station, on a piece of skin of its own.
CROWN_AT = -4.72
PANEL_JOINTS = (("gap", 0.0034), ("crease", 0.0024))  # what the two edges look like, and how wide


def crown_panel():
    """Half length, half width along the skin and corner radius: of the piece of skin, and of the doubler on it."""
    import build_antennas as steered

    return (steered.SKIN["x"][1], steered.SKIN["s"][1], 0.0), (1.15, 0.45, 0.07)


def crown_rivets(M):
    """The rivets of that piece of skin, in the same places. Those below the cover are left out."""
    import build_antennas as steered
    import shapely

    (x0, x1), (s0, s1) = steered.SKIN["x"], steered.SKIN["s"]
    plate = steered.rect(-1.15, -0.45, 1.15, 0.45, 0.07)
    row = np.arange(x0 + 0.02, x1, 0.036)
    inner = [np.column_stack([row, np.full(len(row), q)]) for q in steered.STRINGERS]
    inner += [np.column_stack([np.full(48, q + 0.012), np.linspace(s0 + 0.02, s1 - 0.02, 48)]) for q in steered.INNER]
    inner = np.concatenate(inner)
    near = plate.buffer(0.012).difference(plate.buffer(-0.045))
    inner = inner[~shapely.contains_xy(near, inner[:, 0], inner[:, 1])]
    at = np.concatenate([inner, *[steered.along(plate.buffer(-d).exterior, 0.029, k * 0.5) for k, d in enumerate((0.014, 0.036))]])
    w = np.linspace(0, 2 * np.pi, 121)[:-1]
    rim = steered.disc_place(np.cos(w), np.sin(w), np.zeros(120))
    below = shapely.Polygon(np.column_stack([rim[:, 0], steered.arc(rim[:, 2])])).buffer(0.012)
    at = at[~shapely.contains_xy(below, at[:, 0], at[:, 1])]
    angle = at[:, 1] / steered.HALF
    n = np.column_stack([np.zeros(len(at)), np.cos(angle), np.sin(angle)])
    studs(M, steered.skin_point(at[:, 0], at[:, 1]) + steered.AT, n, 0.0038, 0.0008, 6, "rivet")


def passage_covers():
    """Covers over the two passages, for an aircraft that carries no antenna here."""
    M = s.Mesh("passage-covers")
    for side, (x, z) in PASSAGE.items():
        one = s.Mesh("cover")
        q = [x, np.arccos(z / 2.94) * R] + rounded_rect(0.28, 0.16, 0.05, 6)
        ring_strip(one, skin_at(q), skin_at(q, 0.003), "aircraft-skin", WHITE, uv=np.array(CLEAN))
        cap(one, skin_at(q, 0.003), skin_normal(q).mean(0), "aircraft-skin", WHITE, uv=np.array(CLEAN))
        k = [x, np.arccos(z / 2.94) * R] + rounded_rect(0.25, 0.13, 0.04, 2)
        studs(one, skin_at(k, 0.003), skin_normal(k), 0.005, 0.0008, 6, "seal")
        M.take(one if side == "starboard" else one.mirrored("cover"))
    return M


def rear_line(angle, shift=0.0):
    """Where the slate of the tail begins, as station by angle around the fuselage."""
    k = 1 - (angle + UP) / np.pi
    return -19.35 - shift - 8.4 * k**1.25


def belly_line(x):
    """Height up to which the belly is painted grey."""
    return -1.5 - 1.6 * s.smoother((x - 25.2) / 4.5) ** 1.3


# ── Fairing between wing and body ──────────────────────────────────────────────
class Fairing:
    """How far the belly fairing stands out from the skin, over station and angle."""

    def __init__(self):
        from scipy.interpolate import PchipInterpolator, RectBivariateSpline
        from scipy.ndimage import gaussian_filter1d

        t = s.table(s.SHAPE["bellyFairing"])
        # Drawn out a little at both ends, which makes the bow and the stern of it softer.
        t["x"] = np.where(t["x"] > 7.5, 7.5 + (t["x"] - 7.5) * 1.32, np.where(t["x"] < -3.5, -3.5 + (t["x"] + 3.5) * 1.2, t["x"]))
        order = np.argsort(t["x"])
        bottom, half, top = (PchipInterpolator(t["x"][order], t[k][order]) for k in ("yBottom", "halfWidth", "yTopAtSide"))
        self.x = np.linspace(t["x"].min(), t["x"].max(), 330)
        self.angle = np.linspace(-UP, 0.35, 220)
        out = np.zeros((len(self.x), len(self.angle)))
        for i, x in enumerate(self.x):
            crown, keel, w, mid = s.outline(x)
            b, hw, yt = bottom(x) - 0.03, half(x), top(x)
            k = np.linspace(0, 1, 400)
            # Flat below, round at the corners, upright at the side, then leaning on to the skin.
            a = k * UP
            e = 2 / 2.9
            z1, y1 = hw * np.sin(a) ** e, yt - (yt - b) * np.cos(a) ** e
            y2 = yt + k[1:] * 0.95
            lean = (hw - s.side_at(x, yt)) * (1 - s.smoother(k[1:]))
            z2 = s.side_at(x, y2) + lean
            z, y = np.concatenate([z1, z2]), np.concatenate([y1, y2])
            # Distance in the measure of the skin's own ellipse.
            angle = np.arctan2((y - mid) / (mid - keel), z / w)
            size = np.hypot((y - mid) / (mid - keel), z / w)
            keep = np.maximum.accumulate(angle) <= angle + 1e-9
            out[i] = (np.interp(self.angle, angle[keep], size[keep]) - 1) * (w + mid - keel) / 2
        out = gaussian_filter1d(gaussian_filter1d(out, 4, axis=0), 2, axis=1)
        self.f = RectBivariateSpline(self.x, self.angle, out, kx=3, ky=3)
        # Upper edge of the fairing: the first angle from the keel at which it meets the skin.
        self.edge = np.array([self.angle[np.argmax(row < 0.004)] if (row < 0.004).any() else 0.3 for row in out])
        inside = out[:, 0] > 0.004
        self.x0, self.x1 = self.x[inside][0], self.x[inside][-1]
        self.edge = gaussian_filter1d(np.where(inside, self.edge, -UP), 3)

    def top(self, x):
        return np.interp(x, self.x, self.edge)

    def out(self, x, angle):
        x, angle = np.broadcast_arrays(x, angle)
        inside = (x > self.x[0]) & (x < self.x[-1]) & (angle < self.angle[-1])
        # Bow and stern run out on the skin.
        ends = s.smoother((x - self.x[0]) / 1.3) * s.smoother((self.x[-1] - x) / 1.6)
        return np.where(inside, ends * self.f(np.clip(x, self.x[0], self.x[-1]), np.clip(angle, -UP, 0.35), grid=False), 0)

    def point(self, x, share):
        """Surface at station x, from the keel (0) to the upper edge (1)."""
        a = -UP + share * (self.top(x) + UP)
        return s.skin(x, a, np.maximum(self.out(x, a), 0) + 0.006)

    def wall(self, x, y):
        """Half width of body and fairing at a height."""
        x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
        a = np.linspace(-UP, 1.2, 260)
        result = np.empty(x.size)
        for i, (xi, yi) in enumerate(zip(x.ravel(), y.ravel())):
            p = s.skin(np.full(len(a), xi), a, np.maximum(self.out(np.full(len(a), xi), a), 0))
            result[i] = np.interp(yi, p[:, 1], p[:, 2])
        return result.reshape(x.shape)


FAIRING = Fairing()


def fairing(M, level):
    q = np.linspace(0, 1, lod(level, 84, 48, 20))
    q = 0.75 * (0.5 - 0.5 * np.cos(np.pi * q)) + 0.25 * q
    x = FAIRING.x0 + 0.01 + (FAIRING.x1 - FAIRING.x0 - 0.02) * q
    k = np.linspace(0, 1, lod(level, 32, 18, 9)) ** 0.9
    row = lambda a: 1 - (1544 + 8 + 240 * (1 - a)) / SIZE  # noqa: E731
    uv = lambda u, v: ((u - FAIRING.x0) / (FAIRING.x1 - FAIRING.x0) * 0.99 + 0.005, row(v))  # noqa: E731
    loft(M, FAIRING.point, x, k, "aircraft-wing", uv, BELLY, flip=True)
    if level == 0:
        # The edge lies on the skin with the thickness of a sheet.
        top = np.stack([x, np.full_like(x, 1.0)], -1)
        a = FAIRING.point(top[:, 0], top[:, 1])
        angle = FAIRING.top(x)
        b = s.skin(x, angle + 0.002, -0.002)
        ring_strip(M, a, b, part("line"), closed=False)
        for end in (x[0], x[-1]):
            a = FAIRING.point(np.full_like(k, end), k)
            b = s.skin(np.full_like(k, end), -UP + k * (FAIRING.top(end) + UP), -0.002)
            ring_strip(M, *((a, b) if end == x[0] else (b, a)), part("line"), closed=False)


# ── Fuselage ───────────────────────────────────────────────────────────────────
def tessellate(lo, hi, lines, grid, clear):
    """Triangles of a rectangle that follow all the lines."""
    from mathutils import Vector
    from mathutils.geometry import delaunay_2d_cdt
    from scipy.spatial import cKDTree

    verts, edges = [], []
    for p, closed in lines:
        first = len(verts)
        verts += [tuple(q) for q in p]
        edges += [(first + i, first + i + 1) for i in range(len(p) - 1)]
        if closed:
            edges.append((first + len(p) - 1, first))
    near = np.concatenate([dense(np.asarray(p), 0.05, c) for p, c in lines])
    keep = cKDTree(near).query(grid)[0] > clear
    verts += [tuple(q) for q in grid[keep]]
    co, _, faces, *_ = delaunay_2d_cdt([Vector(v) for v in verts], edges, [], 0, 1e-5)
    p = np.array([c[:] for c in co])
    t = np.array([f[:] for f in faces if len(f) == 3])
    c = p[t].mean(1)
    inside = (c > np.array(lo)).all(1) & (c < np.array(hi)).all(1)
    return p, t[inside]


def stations(level):
    """Where the skin has rings of vertices: dense where it is curved along the body."""
    step = lod(level, 0.085, 0.13, 0.22)
    nose = s.NOSE - (np.arange(0.3, 3.6, step)) ** 2
    nose = nose[nose > 20]
    barrel = np.arange(s.FRAME0 - 7 * s.PITCH, -11, -lod(level, 1, 2, 5) * s.PITCH)
    tail = np.arange(-11, s.TAIL + 0.3, -lod(level, 0.61, 0.9, 1.6))
    return np.concatenate([nose, barrel, tail, [s.TAIL]])


def features(level, starboard):
    """Everything that is drawn into the skin of one side: lines, and areas with their meaning."""
    import shapely

    c = lod(level, 8, 3, 1)
    lines, areas = [], []
    poly = lambda q: shapely.Polygon(q)  # noqa: E731

    def area(kind, q, step=0.25):
        q = dense(np.asarray(q), step)
        lines.append((q, True))
        areas.append((kind, poly(q)))
        return q

    for x in s.windows():
        w, h = (s.WINDOW["width"], s.WINDOW["height"]) if level < 2 else (0.26, 0.43)
        o = rounded_rect(w, h, s.WINDOW["corner"] if level < 2 else 0, c)
        area(("window", x), on_side(x + o[:, 0], s.WINDOW["y"] + o[:, 1]))
    for pane in s.SHAPE["cockpitWindows"]["panes"]:
        area(("cockpit", pane["name"]), cockpit_outline(pane, level))
    if level == 0:
        # The piece of skin that carries the antenna: its joint, and the edge of the doubler that lies on it.
        for (a, b, rc), joint, inner in zip(crown_panel(), PANEL_JOINTS, ("panel", "panel")):
            for grow, kind in ((joint[1], joint[0]), (0.0, inner)):
                o = rounded_rect(2 * (a + grow), 2 * (b + grow), rc + grow if rc else 0, 5)
                area((kind, "antenna"), o * [1, R / 2.94] + [CROWN_AT, UP * R], 0.06)
        x, z = PASSAGE["starboard" if starboard else "port"]
        area(("passage", x), [x, np.arccos(z / 2.94) * R] + rounded_rect(0.22, 0.1, 0.04, 5))
    if level < 2:
        for name, x in s.DOORS:
            y = s.FLOOR + s.DOOR["height"] / 2
            w, h, rc = s.DOOR["width"], s.DOOR["height"], s.DOOR["corner"]
            rim = lambda d: on_side(*(rounded_rect(w + 2 * d, h + 2 * d, rc + d, lod(level, 8, 3)) + [x, y]).T)  # noqa: B023,E731
            area(("band", name), rim(0.085))
            area(("plain", name), rim(0.04))
            if level < 2:
                # A gap narrower than a pixel breaks into dashes, so far versions have a wide pale one.
                area(("gap", name), rim(lod(level, 0.01, 0.034)))
                area(("leaf", name), rim(0.0))
                o = rounded_rect(0.18, 0.28, 0.08, 7)
                area(("door-window", x), on_side(x + o[:, 0], y + h / 2 - 0.55 + o[:, 1]))
        if starboard or level == 0:
            for d in s.SHAPE["doors"]["cargo"]:
                if (d["side"] == "right") != starboard or level:
                    continue
                x, y = s.NOSE - d["s"], d["yBottom"] + d["height"] / 2
                for grow, kind in ((0.008, "gap"), (0.0, "leaf")):
                    o = rounded_rect(d["width"] + 2 * grow, d["height"] + 2 * grow, 0.1 + grow, 5)
                    area((kind, d["name"]), on_side(x + o[:, 0], y + o[:, 1]))
    # Lines of colour, the seam of the nose cone, the edges of the parts that come off.
    a = np.linspace(-UP, UP, lod(level, 49, 33, 17))
    for shift in (0.0, -0.22, -0.36):
        lines.append((np.stack([rear_line(a, shift), a * R], -1), False))
    x = np.arange(29.6, -27, -lod(level, 0.61, 1.22, 2.44))
    lines.append((np.vstack([[[29.7, -UP * R]], on_side(x, belly_line(x))]), False))
    if level < 2:
        for d in lod(level, (-0.0045, 0.0045), (-0.018, 0.018)):
            lean = 30.95 + d + np.tan(np.radians(4)) * s.skin(30.95, a)[:, 1]
            lines.append((np.stack([lean, a * R], -1), False))
    frames = np.array([FORE - k * s.PITCH for k in range(0, 21, lod(level, 1, 2, 4))])
    for cut in s.CUT.values():
        lines.append((on_side(frames, np.full_like(frames, cut)), False))
    k = -1
    while FORE - k * TILE < s.NOSE:
        k -= 1
    for k in range(k + 1, 4):
        x = FORE - k * TILE
        if s.TAIL < x < s.NOSE - 0.1:
            lines.append((np.stack([np.full_like(a, x), a * R], -1), False))
    return lines, areas


def cockpit_outline(pane, level):
    """A pane between its corners, with round corners, as station and arc."""
    q = np.array([on_side(np.float64(x), np.float64(y)) for x, y, _ in pane["corners"]])
    for k, (x, y, z) in enumerate(pane["corners"]):
        if z < 0.1:
            # Beside the middle post: the angle follows from the width, not from the height.
            half = float(s.outline(x)[2])
            q[k, 1] = np.arccos(z / half) * R
    if np.cross(q[1] - q[0], q[2] - q[1]) < 0:
        q = q[::-1]
    # Around the nose an arc of the map is longer than the real one.
    k = float(s.outline(q[:, 0].mean())[2]) / R
    p = q * [1, k]
    radius, n, out = 0.075, lod(level, 5, 2, 1), []
    for a, b, c in zip(np.roll(p, 1, 0), p, np.roll(p, -1, 0)):
        u, v = (a - b) / np.linalg.norm(a - b), (c - b) / np.linalg.norm(c - b)
        if n == 1:
            out.append(b + (u + v) * 0.02)
            continue
        for t in np.linspace(0, 1, n):
            out.append(b + u * radius * (1 - t) ** 2 + v * radius * t**2)
    return np.array(out) / [1, k]


def skin_half(level, starboard):
    """One half of the skin: meshes of the fixed fuselage, of the crown and of the side that come off."""
    import shapely

    fixed, crown, side = (s.Mesh(n) for n in ("fixed", "crown", "side"))
    lines, areas = features(level, starboard)
    a = np.linspace(-UP, UP, lod(level, 49, 33, 17))
    xs = stations(level)
    lo, hi = (s.TAIL, -UP * R), (xs[0], UP * R)
    edge = [(x, UP * R) for x in xs] + [(s.TAIL, t * R) for t in a[::-1][1:-1]]
    edge += [(x, -UP * R) for x in xs[::-1]] + [(xs[0], t * R) for t in a[1:-1]]
    lines.append((np.array(edge), True))
    grid = np.array([(x, t * R) for x in xs[1:-1] for t in a[1:-1]])
    if level == 0:
        # As fine as the skin of the detailed antenna, so that the two surfaces lie on each other.
        l, b, _ = crown_panel()[0]
        x, v = np.meshgrid(CROWN_AT + np.linspace(-l, l, 11), UP * R - np.arange(0.0, b, 0.06) * R / 2.94)
        on = (np.abs(grid[:, 0] - CROWN_AT) < l) & (grid[:, 1] > UP * R - b * R / 2.94)
        grid = np.concatenate([grid[~on], np.column_stack([x.ravel(), v.ravel()])[len(x[0]) :]])
    p, t = tessellate(lo, hi, lines, grid, lod(level, 0.06, 0.12, 0.2))
    c = p[t].mean(1)

    # What each triangle is: the last and innermost area that holds it.
    kind = np.full(len(t), "skin", dtype=object)
    for tag, shape in areas:
        shapely.prepare(shape)
        inside = shapely.contains_xy(shape, c[:, 0], c[:, 1])
        kind[inside] = tag[0] if tag[0] in ("gap", "crease", "band", "plain", "leaf", "panel") else "hole"
        if tag[0] in ("window", "cockpit", "door-window") and level:
            kind[inside] = "pane"
    kind[kind == "plain"] = "skin"
    seam = 30.95 + np.tan(np.radians(4)) * s.skin(30.95, c[:, 1] / R)[:, 1]
    if level < 2:
        kind[np.abs(c[:, 0] - seam) < lod(level, 0.0042, 0.017)] = "gap"

    frames = np.array([FORE - k * s.PITCH for k in range(0, 21, lod(level, 1, 2, 4))])[::-1]
    high, low = (np.interp(c[:, 0], frames, on_side(frames, np.full_like(frames, s.CUT[k]))[:, 1]) for k in ("high", "low"))
    opens = (c[:, 0] < FORE) & (c[:, 0] > AFT) & (c[:, 1] > low)
    region = np.where(opens, np.where(c[:, 1] > high, 1, 2), 0)

    angle = c[:, 1] / R
    tail = c[:, 0] < rear_line(angle)
    stripe = (c[:, 0] < rear_line(angle, -0.36)) & (c[:, 0] > rear_line(angle, -0.22))
    xb = np.concatenate([np.arange(29.6, -27, -lod(level, 0.61, 1.22, 2.44))])
    line = np.interp(c[:, 0], xb[::-1], on_side(xb, belly_line(xb))[::-1, 1])
    belly = (c[:, 1] < line) & (c[:, 0] < 29.7)
    colour = np.select([tail, stripe, belly], [1, 2, 3], 0)
    colours = np.array([WHITE, SLATE, BAND, BELLY], float)
    tile = np.floor((FORE - c[:, 0]) / TILE).astype(int)
    cone = (c[:, 0] > seam) | np.isin(kind, ("leaf", "band", "panel"))
    kind[kind == "leaf"] = "skin"

    # Nothing of the skin is seen below the fairing.
    hidden = (FAIRING.out(p[:, 0], p[:, 1] / R) > 0.02) & (p[:, 1] / R < FAIRING.top(p[:, 0]) - 0.03)
    buried = hidden[t].all(1)
    xyz, normal = skin_at(p), skin_normal(p)
    for r_, M in enumerate((fixed, crown, side)):
        for key in {(k, int(q), int(j), bool(o)) for k, q, j, o in zip(kind, colour, tile, cone) if k != "hole"}:
            pick = (region == r_) & (kind == key[0]) & (colour == key[1]) & (tile == key[2]) & (cone == key[3]) & ~buried
            if not pick.any():
                continue
            if key[0] in ("gap", "crease", "pane"):
                material, uv = part({"gap": lod(level, "gap", "mark"), "crease": "mark"}.get(key[0], "pane"))
                M.add(xyz, normal, uv, t[pick], material)
                continue
            u = (p[:, 0] - (FORE - (key[2] + 1) * TILE)) / TILE
            v = 1 - (UP - p[:, 1] / R) / np.pi * ROWS_SKIN / SIZE
            if key[3]:
                # The cone of the weather radar and the doors are one piece each: a spot of the map without joints.
                u, v = CLEAN[0] + 0.015 * (u - 0.5), CLEAN[1] + 0.012 * (p[:, 1] / R)
            paint = colours[key[1]] if key[0] == "skin" else np.array(PANEL if key[0] == "panel" else (186, 190, 191))
            M.add(xyz, normal, np.stack([u, v], -1), t[pick], "aircraft-skin", paint)
    # Tip of the nose.
    ring = np.array([(xs[0], t * R) for t in a])
    q = skin_at(ring)
    tip = np.array([[s.NOSE, float(s.outline(s.NOSE)[0]), 0]])
    m = len(a)
    uv = np.full((m + 1, 2), CLEAN)
    faces = [[i, m, i + 1] for i in range(m - 1)]
    fixed.add(np.vstack([q, tip]), np.vstack([skin_normal(ring), [[1, 0, 0]]]), uv, faces, "aircraft-skin", WHITE)
    if level == 0:
        windows(fixed, side, areas)
    return fixed, crown, side


def pocket(M, q, rings, finishes, paint, scale=1.0):
    """Steps down from an outline on the skin: rings of (inwards, depth) joined by finishes.
    Returns the last ring and the direction out of the pocket."""
    p, n = skin_at(q), skin_normal(q)
    t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    inwards = np.cross(n, t)
    last = p
    for (shrink, depth), finish in zip(rings, finishes):
        new = p + inwards * shrink - n * depth
        if finish:
            if finish == "paint":
                ring_strip(M, last, new, "aircraft-skin", paint, uv=np.array(CLEAN))
            else:
                ring_strip(M, last, new, part(finish))
        last = new
    return last, n.mean(0) / np.linalg.norm(n.mean(0)), (p, n, inwards)


def blind_level(x):
    """Share of a window that its blind covers; in cruise by day many are partly drawn."""
    if not x:
        return 0.0
    k = np.sin(x * 12.9898 + 4.1) * 43758.5453
    k -= np.floor(k)
    return 0.0 if k < 0.66 else 1.0 if k > 0.93 else (k - 0.66) / 0.27 * 0.75


def windows(fixed, side, areas):
    for (kind, name), shape in (a for a in areas if a[0][0] in ("window", "cockpit", "door-window", "passage")):
        q = np.asarray(shape.exterior.coords)[:-1]
        if kind == "passage":
            last, n, _ = pocket(fixed, q, [(0, 0.005), (0.004, 0.006), (0.004, 0.12)], ["edge", "primer", "dark"], WHITE)
            cap(fixed, last, n, part("dark"))
            continue
        if kind == "cockpit":
            last, n, (p, nn, inw) = pocket(fixed, q, [(0.004, 0.003), (0.008, 0.013), (0.032, 0.015)], ["paint", "seal", "seal"], WHITE)
            cap(fixed, last, n, "aircraft-glass", uv=(0.5, 0.5))
            deep = p + inw * 0.03 - nn * 0.12
            ring_strip(fixed, last - nn * 0.004, deep, part("dark"))
            cap(fixed, deep - n * 0.1, n, part("dark"))
            continue
        opens = kind == "window" and AFT < name < FORE
        M = side if opens else fixed
        rings = [(0.003, 0.0025), (0.013, 0.007), (0.022, 0.0075)]
        last, n, (p, nn, inw) = pocket(M, q, rings, ["paint", "mark", "seal"], SLATE if name < -22.2 else WHITE)
        cap(M, last, nn.mean(0), "aircraft-glass", uv=(0.5, 0.5))
        a = p + inw * 0.022 - nn * 0.012
        b = p + inw * 0.004 - nn * 0.07
        c = p - inw * 0.02 - nn * 0.116
        ring_strip(M, a, b, part("lining"))
        ring_strip(M, b, c, part("lining"))
        if opens:
            ring_strip(M, c, p - inw * 0.05 - nn * 0.117, part("lining"))
            continue
        back(M, c, n, name if kind == "window" else 0.0)


def back(M, ring, n, x):
    """What stands behind a window: the dark cabin, and the blind as far as it is drawn."""
    ring = ring - n * 0.004
    cap(M, ring - n * 0.1, n, part("dark"))
    k = blind_level(x)
    if not k:
        return
    lo, hi = ring.min(0), ring.max(0)
    y = hi[1] - k * (hi[1] - lo[1])
    up = ring[ring[:, 1] >= y - 1e-6]
    if len(up) < 3:
        return
    # Cut the ring at the lower edge of the blind.
    out = []
    for a, b in zip(ring, np.roll(ring, -1, 0)):
        if a[1] >= y:
            out.append(a)
        if (a[1] - y) * (b[1] - y) < 0:
            out.append(a + (b - a) * (y - a[1]) / (b[1] - a[1]))
    cap(M, np.array(out), n, part("shade"))


# ── Structure behind the skin that comes off ───────────────────────────────────
def structure(M, a0, a1, window=False, ends=(True, True)):
    """Frames, stringers, longerons and insulation of a panel between two angles, seen from inside."""
    arc = np.linspace(a0, a1, max(4, int((a1 - a0) * R / 0.36)))
    frames = [FORE - k * s.PITCH for k in range(21)]
    cut = s.angle_at(FORE, s.CUT["high"]), s.angle_at(FORE, s.CUT["low"])

    def at(x, t, out):
        # The panel follows its cuts, which lie at one height, not at one angle.
        hi, lo = s.angle_at(x, s.CUT["high"]), s.angle_at(x, s.CUT["low"])
        t = np.where(t > UP, np.pi - t, t)
        k = np.where(t > cut[0], hi + (t - cut[0]) / (UP - cut[0]) * (UP - hi), lo + (t - cut[1]) / (cut[0] - cut[1]) * (hi - lo))
        return s.skin(x, k, out)

    def mirror(t, p):
        return np.where((t > UP)[..., None], p * [1, 1, -1], p)

    surf = lambda x, t, out: mirror(t, at(x, t, out))  # noqa: E731
    # Frames: a web with a flange on the inside.
    for k, x in enumerate(frames):
        w = 0.0016
        x = x - 0.012 if k == 0 else x + 0.012 if k == 20 else x
        for sgn in (1, -1):
            f = lambda u, t: surf(x + sgn * w + 0 * u, t, -0.012 - u * 0.1)  # noqa: B023,E731
            loft(M, f, [0, 1], arc, part("primer"), flip=sgn > 0)
        f = lambda u, t: surf(x - 0.016 + u * 0.032, t, -0.114 + 0 * u)  # noqa: B023,E731
        loft(M, f, [0, 1], arc, part("primer"))
    # Insulation in soft fields between the frames, with a hole at each window.
    inside = np.array([0.0, 0.05, 0.13, 0.305, 0.48, 0.56, 0.61]) if window else np.array([0.0, 0.06, 0.2, 0.41, 0.55, 0.61])
    if window:
        lo, hi = (float(s.angle_at(FORE, s.WINDOW["y"] + d)) for d in (-0.262, 0.262))
        t = np.unique(np.concatenate([np.linspace(a0, lo, 4), np.linspace(lo, hi, 3), np.linspace(hi, a1, 4)]).round(9))
        inside = np.array([0.0, 0.05, 0.139, 0.305, 0.471, 0.56, 0.61])
    else:
        t = arc
    pillow = lambda x: 0.052 + 0.03 * np.abs(np.sin(np.pi * (FORE - x) / s.PITCH)) ** 0.6  # noqa: E731
    for k in range(20):
        x = FORE - k * s.PITCH - inside
        mask = None
        if window:
            m = (t[:-1] + t[1:]) / 2
            mx = (inside[:-1] + inside[1:]) / 2
            mask = ((mx > 0.139) & (mx < 0.471))[:, None] & ((m > lo) & (m < hi))[None]
        f = lambda u, v: surf(u, v, -pillow(u))  # noqa: E731
        loft(M, f, x, t, part("insulation"), flip=True, skip=None if mask is None else mask[:, ::-1])
    if window:
        # A frame around each window closes the corners of the hole in the insulation.
        for k in range(20):
            o = [rounded_rect(s.WINDOW["width"] + 2 * d, s.WINDOW["height"] + 2 * d, corner, 5) for d, corner in ((-0.012, 0.118), (0.09, 0.04))]
            q = [on_side(FORE - (k + 0.5) * s.PITCH + e[:, 0], s.WINDOW["y"] + e[:, 1]) for e in o]
            ring_strip(M, skin_at(q[0], -0.05), skin_at(q[1], -0.05), part("primer"))
    # Along the cuts: a longeron, and the edge of the skin itself.
    for a, sign in ((a0, 1), (a1, -1)):
        x = np.array(frames)
        row = lambda d, out: surf(x, np.full_like(x, a + sign * d / R), out)  # noqa: B023,E731
        q = [row(0, 0), row(0, -0.005), row(0.006, -0.005), row(0.006, -0.06), row(0.03, -0.06)]
        for (p0, p1), finish in zip(zip(q, q[1:]), ("edge", "edge", "primer", "primer")):
            ring_strip(M, *((p0, p1) if sign > 0 else (p0[::-1], p1[::-1])), part(finish), closed=False)
    # At both ends: skin, stringers cut across, insulation behind them.
    for x, sign in ((FORE, 1), (AFT, -1)):
        row = lambda dx, out: surf(np.full_like(arc, x - sign * dx), arc, out)  # noqa: B023,E731
        q = [row(0, 0), row(0, -0.005), row(0.012, -0.005), row(0.02, -0.052)]
        for (p0, p1), finish in zip(zip(q, q[1:]), ("edge", "edge", "insulation")):
            ring_strip(M, *((p0[::-1], p1[::-1]) if sign > 0 else (p0, p1)), part(finish), closed=False)
        for t0 in np.arange(a0 + 0.1 / R, a1 - 0.05 / R, 0.21 / R):
            stringer(M, surf, x, sign, t0)


def stringer(M, surf, x, sign, t):
    """The end of a stringer with a hat section, which looks out from below the insulation."""
    d = np.array([-0.032, -0.016, -0.011, 0.011, 0.016, 0.032]) / R
    h = np.array([0.004, 0.005, 0.033, 0.033, 0.005, 0.004])
    a = np.array([surf(np.float64(x - sign * 0.003), np.float64(t + k), -j) for k, j in zip(d, h)])
    b = np.array([surf(np.float64(x - sign * 0.05), np.float64(t + k), -j) for k, j in zip(d, h)])
    c = np.array([surf(np.float64(x - sign * 0.003), np.float64(t + k), -j + 0.003) for k, j in zip(d, h)])
    for p0, p1 in ((a, b), (b, a)) if sign > 0 else ((b, a), (a, b)):
        ring_strip(M, p0, p1, part("primer"), closed=False)
    for p0, p1 in ((a, c), (c, a)):
        ring_strip(M, p0, p1, part("edge"), closed=False)


def opening():
    """What stays where the shell was: cut edges with their layers, end frames, and closures behind them."""
    M = s.Mesh("opening")
    low = float(s.angle_at(FORE, s.CUT["low"]))
    arc = np.linspace(low - 0.35, np.pi - low + 0.35, 46)

    def at(x, t, out):
        p = s.skin(x, np.where(t > UP, np.pi - t, t), out)
        return np.where((t > UP)[..., None], p * [1, 1, -1], p)

    for x, sign in ((FORE, 1), (AFT, -1)):
        row = lambda dx, out: at(np.full_like(arc, x + sign * dx), arc, out)  # noqa: B023,E731
        steps = [(0, 0.0), (0, -0.005), (0.01, -0.005), (0.014, -0.045), (0.014, -0.05), (0.0, -0.05), (0.0, -0.118), (0.05, -0.118), (0.05, -0.2)]
        finish = ["edge", "edge", "insulation", "insulation", "primer", "primer", "primer", "lining"]
        q = [row(*k) for k in steps]
        for (p0, p1), f in zip(zip(q, q[1:]), finish):
            ring_strip(M, *((p0, p1) if sign > 0 else (p0[::-1], p1[::-1])), part(f), closed=False)
        wall = row(0.05, -0.15)
        if sign > 0:
            side = wall[(wall[:, 1] <= HEADROOM) & (wall[:, 2] > 0)]
            top = np.array([wall[0, 0], HEADROOM, np.interp(HEADROOM, wall[:30, 1], wall[:30, 2])])
            wall = np.vstack([side, [top, top * [1, 1, -1]], side[::-1] * [1, 1, -1]])
        # Down to the keel, because the cabin shows the hold as well.
        low_t = np.linspace(s.angle_at(x, wall[-1, 1]), -np.pi - s.angle_at(x, wall[-1, 1]), 26)[1:-1]
        under = s.skin(np.full(len(low_t), x + sign * 0.05), np.where(low_t < -UP, -np.pi - low_t, low_t), -0.15) * [1, 1, 1]
        under[:, 2] *= np.where(low_t < -UP, 1, -1)
        ring = np.vstack([wall, under])
        cap(M, ring if sign > 0 else ring[::-1], (-sign, 0, 0), part("lining"))
        for t in np.arange(low + 0.06, np.pi - low, 0.21 / R):
            stringer(M, at, x, -sign, t)
    # The edge of the lower half, then a deck that closes the hold.
    xs = np.array([FORE - k * s.PITCH for k in range(21)])
    for side in (1, -1):
        row = lambda d, out: s.skin(xs, s.angle_at(xs, s.CUT["low"]) - d / R, out) * [1, 1, side]  # noqa: B023,E731
        q = [row(0, 0), row(0, -0.005), row(0.006, -0.005), row(0.006, -0.06), row(0.004, -0.06), row(0.004, -0.118), row(0.25, -0.118)]
        for (p0, p1), f in zip(zip(q, q[1:]), ("edge", "edge", "primer", "primer", "insulation", "insulation")):
            ring_strip(M, *((p0[::-1], p1[::-1]) if side > 0 else (p0, p1)), part(f), closed=False)
    # Above the ceiling the crown stays open forward, so that the cables can be followed to the antenna.
    above = float(s.angle_at(FORE, HEADROOM))
    arc = np.linspace(above, np.pi - above, 30)
    end = FORE + 3 * s.PITCH + 0.15
    for k in (1, 2, 3):
        x = FORE + k * s.PITCH
        for sgn in (1, -1):
            f = lambda u, t: at(x + sgn * 0.0016 + 0 * u, t, -0.012 - u * 0.1)  # noqa: B023,E731
            loft(M, f, [0, 1], arc, part("primer"), flip=sgn > 0)
        f = lambda u, t: at(x - 0.016 + u * 0.032, t, -0.114 + 0 * u)  # noqa: B023,E731
        loft(M, f, [0, 1], arc, part("primer"))
    pillow = lambda x: 0.052 + 0.03 * np.abs(np.sin(np.pi * (FORE - x) / s.PITCH)) ** 0.6  # noqa: E731
    loft(M, lambda u, v: at(u, v, -pillow(u)), np.linspace(FORE + 0.05, end, 19), arc, part("insulation"))
    wall = at(np.full_like(arc, end), arc, -0.05)
    cap(M, wall, (-1, 0, 0), part("panel"))
    edge = float(s.side_at(FORE, HEADROOM)) - 0.05
    floor = np.array([[FORE + 0.05, HEADROOM, edge], [end, HEADROOM, edge], [end, HEADROOM, -edge], [FORE + 0.05, HEADROOM, -edge]])
    cap(M, floor, (0, 1, 0), part("insulation"))
    return M


HEADROOM = s.CEILING + 0.06


def opening_deck():
    """Closes the hold below the opening for as long as no cabin with its floor stands there."""
    M = s.Mesh("opening-deck")
    xs = np.array([FORE - k * s.PITCH for k in range(21)])
    y = s.CUT["low"] - 0.22
    deck = lambda x, k: np.stack(np.broadcast_arrays(x, y, k * s.side_at(x, np.full_like(x, y), -0.1)), -1)  # noqa: E731
    loft(M, deck, xs, [-1, 1], part("primer"), flip=True)
    return M


def blinds(side):
    """Stands behind the windows of the shell for as long as no cabin does."""
    M = s.Mesh("blind-starboard")
    for x in s.windows():
        if AFT < x < FORE:
            q = on_side(*(rounded_rect(s.WINDOW["width"], s.WINDOW["height"], s.WINDOW["corner"], 8) + [x, s.WINDOW["y"]]).T)
            p, n = skin_at(q), skin_normal(q)
            t = np.roll(p, -1, 0) - np.roll(p, 1, 0)
            t /= np.linalg.norm(t, axis=1, keepdims=True)
            back(M, p - np.cross(n, t) * 0.02 - n * 0.117, n.mean(0), x)
    return M if side > 0 else M.mirrored("blind-port")


# ── Wing ───────────────────────────────────────────────────────────────────────
ROOT_STEPS = np.array([-0.04, 0.0, 0.012, 0.04, 0.085, 0.15, 0.24, 0.36, 0.5, 0.68, 0.9])


def contour(level):
    c = np.linspace(-1, 1, lod(level, 81, 57, 29, 9))
    return np.sign(c) * np.abs(c) ** 1.12


def wing_uv(c, z):
    """Upper side in the first strip of the map, lower side in the second; chord share downwards."""
    x = c * c
    row = np.where(c >= 0, 4 + x * 632, 652 + x * 552)
    return z / s.TIP * 0.998 + 0.001, 1 - row / SIZE


_root = {}


def root_steps(level):
    return ROOT_STEPS if level == 0 else ROOT_STEPS[[0, 1, 3, 5, 7, 9]] if level == 1 else ROOT_STEPS[[0, 1, 5, 9]]


def root_rows(level):
    """The wing beside the body, with the fillet that grows out of it."""
    if level in _root:
        return _root[level]
    c = contour(level)
    steps = root_steps(level)
    xc = c * c
    # Wide around the nose of the wing and above, narrower below, running out at the trailing edge.
    radius = np.where(c > 0, 0.72 + 0.12 * s.smoother((xc - 0.1) / 0.4), 0.72 - 0.3 * s.smoother(xc / 0.12))
    radius = radius * (1 - 0.93 * s.smoother((xc - 0.3) / 0.69))
    rows = []
    for t in steps:
        z = np.full_like(c, 3.0 + max(t, 0))
        # In front the fillet reaches far forward along the body, like a glove.
        bend = 1 - np.sqrt(np.clip(1 - (1 - np.clip(t / radius, 0, 1)) ** 2, 0, 1))
        lift, reach = radius * bend, 1.2 * np.exp(-((c / 0.2) ** 2)) * bend
        for _ in range(7):
            p = s.wing_point(c, z)
            e = 1e-3
            d = s.wing_point(np.clip(c + e, -1, 1), z) - s.wing_point(np.clip(c - e, -1, 1), z)
            n = np.stack([d[:, 1], -d[:, 0]], -1)
            n /= np.linalg.norm(n, axis=1, keepdims=True)
            q = p[:, :2] + n * lift[:, None] + reach[:, None] * [1, 0]
            z = 0.4 * z + 0.6 * (FAIRING.wall(q[:, 0], q[:, 1]) + (t + 0.009 if t >= 0 else t))
        rows.append(np.column_stack([q, z]))
    _root[level] = c, np.array(rows)
    return _root[level]


def grid_normals(p):
    """Normals of a grid of points from its neighbours: d/dcolumn × d/drow."""
    du, dv = np.gradient(p, axis=0), np.gradient(p, axis=1)
    n = np.cross(dv, du)
    return n / np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-12)


def wing(M, level):
    c, rows = root_rows(level)
    first = rows[-1]
    z0 = first[:, 2]
    n = lod(level, 46, 24, 10)
    k = np.linspace(0, 1, n)
    # More stations where the tip bends and where the plan has its corner.
    z = np.unique(np.concatenate([SIDE_STEPS[level], 27.4 + (s.TIP - 0.1 - 27.4) * k[:: lod(level, 3, 3, 3)], s.TIP - 0.09 * (1 - np.sin(np.linspace(0, UP, lod(level, 6, 4, 2))))]))
    grid = [r_ for r_ in rows]
    for zi in z:
        grid.append(s.wing_point(c, np.maximum(zi, z0 + (zi - 4.1) * 0.02 + 0.05)))
    p = np.array(grid)
    m = len(rows)
    nn = grid_normals(p)
    # Where the fillet leaves the body it takes over the normals of the body, so that no edge shows.
    for i, step in enumerate(root_steps(level)):
        k = 1 - s.smoother(step / 0.16)
        if k > 0:
            x, y, h = p[i, :, 0], p[i, :, 1], 0.01
            slope = [(FAIRING.wall(x + h, y) - FAIRING.wall(x - h, y)) / (2 * h), (FAIRING.wall(x, y + h) - FAIRING.wall(x, y - h)) / (2 * h)]
            body = np.stack([-slope[0], -slope[1], np.ones_like(x)], -1)
            nn[i] = nn[i] * (1 - k) + k * body / np.linalg.norm(body, axis=1, keepdims=True)
            nn[i] /= np.linalg.norm(nn[i], axis=1, keepdims=True)
    # Away from the body the exact surface is known.
    e = 1e-3
    q = p[m:]
    cc = np.broadcast_to(c, q.shape[:2])
    dc = s.wing_point(np.clip(cc + e, -1, 1), q[..., 2]) - s.wing_point(np.clip(cc - e, -1, 1), q[..., 2])
    dz = s.wing_point(cc, np.minimum(q[..., 2] + e, s.TIP - 1e-4)) - s.wing_point(cc, q[..., 2] - e)
    exact = np.cross(dc, dz)
    exact /= np.maximum(np.linalg.norm(exact, axis=-1, keepdims=True), 1e-12)
    nn[m + 1 :] = exact[1:]
    u, v = wing_uv(cc[:1], p[..., 2])
    half = len(c) // 2
    # Both sides of the nose belong to a strip of their own; the trailing edge is a third.
    for sl in (np.s_[: half + 1], np.s_[half:]):
        cs = np.where(c[sl] == 0, 1e-9 if sl.start else -1e-9, c[sl])
        uu, vv = wing_uv(np.broadcast_to(cs, p[:, sl].shape[:2]), p[:, sl, 2])
        # The fillet is a painted part of the fairing; the wing with its bare nose begins beside it.
        for rows_, uv, paint in ((np.s_[:m], np.array(PLAIN), BELLY), (np.s_[m - 1 :], np.stack([uu, vv], -1)[m - 1 :].reshape(-1, 2), WING)):
            q = p[rows_][:, sl]
            M.add(q, nn[rows_][:, sl], uv, s.quads(*q.shape[:2]), "aircraft-wing", paint, s.flex(q[..., 2]).ravel())
    if level < 2:
        a, b = p[:, 0], p[:, -1]
        ring_strip(M, a, b, part("wing"), flex=np.concatenate([s.flex(a[:, 2]), s.flex(b[:, 2])]), closed=False)


SIDE_STEPS = [  # stations of the wing outside the root, by level
    np.concatenate([np.arange(4.2, 14, 0.55), np.arange(14, 27.4, 0.8)]),
    np.concatenate([np.arange(4.3, 14, 0.8), np.arange(14, 27.4, 1.5)]),
    np.array([4.4, 6, 7.5, 9, 10.5, 12, 14, 17, 20, 23.5, 26.5]),
]


def wing_height(x, z, upper=False):
    """Height of the lower (or upper) side of the wing below a point of the plan."""
    c = np.linspace(0, 1, 160) * (1 if upper else -1)
    p = s.wing_point(c, np.full_like(c, z))
    order = np.argsort(p[:, 0])
    return np.interp(x, p[order, 0], p[order, 1])


def flap_fairings(M, level):
    t = s.table(s.SHAPE["flapTrackFairings"], "rows")
    for z, s0, s1, w, depth in zip(*(t[k] for k in ("z", "sStart", "sEnd", "width", "depthBelowWing"))):
        x0, x1 = s.NOSE - s0, s.NOSE - s1
        edge = s.wing_point(np.array([-1.0]), np.array([z]))[0]

        def body(u, a):
            x = x0 + (x1 - x0) * u
            under = np.where(x > edge[0], wing_height(np.maximum(x, edge[0]), z), edge[1] - 0.03 * (edge[0] - x))
            # Long round nose, a body that is fullest behind the middle, a pointed end.
            f = np.sin(np.pi * np.clip(u, 0, 1) ** 0.82) ** 0.72
            top = under + 0.05 * f
            low = under - depth * f
            mid, half = (top + low) / 2, (top - low) / 2
            side, up = np.cos(a), np.sin(a)
            return np.stack([x, mid + half * np.sign(up) * np.abs(up) ** 0.85, z + w / 2 * f * np.sign(side) * np.abs(side) ** 0.85], -1)

        u = 0.5 - 0.5 * np.cos(np.linspace(0.02, 1, lod(level, 22, 11, 5)) * np.pi)
        a = np.linspace(-np.pi, np.pi, lod(level, 19, 11, 5)) + 1e-4
        uv = np.array(PLAIN)
        loft(M, body, u, a, "aircraft-wing", lambda u, a: (uv[0] + 0 * u, uv[1] + 0 * u), WING, flex=float(s.flex(z)))


PLAIN = (0.535, 1 - 1900 / SIZE)


# ── Tail ───────────────────────────────────────────────────────────────────────
def tail_uv(c, k, col, share=0.28):
    return (col + 4 + k * 1008) / SIZE, 1 - (1220 + c * c * 312) / SIZE


def tailplane(M, level):
    from scipy.interpolate import PchipInterpolator

    t = s.table(s.SHAPE["tailplane"])
    lead, chord, y, tc = (PchipInterpolator(t["z"], t[k]) for k in ("xLeading", "chord", "y", "tc"))
    tip = t["z"][-1]

    def f(z, c):
        xc, _, half = s.tail_section(c)
        close = np.sqrt(np.clip(1 - np.clip((z - tip + 0.05) / 0.05, 0, 1) ** 2, 0, 1))
        h = half * tc(z) * chord(z) * close + np.sign(c) * 0.004 * xc * close
        a = np.radians(s.SHAPE["tailplane"]["incidenceDeg"])
        dx = xc * chord(z)
        return np.stack([lead(z) - dx * np.cos(a), y(z) + h - dx * np.sin(a), z + 0 * c], -1)

    z = np.concatenate([np.linspace(0.45, 8.2, lod(level, 16, 9, 5, 2)), np.linspace(8.5, tip - 0.06, lod(level, 11, 7, 4, 2)), tip - 0.05 + 0.05 * np.sin(np.linspace(0, UP, lod(level, 4, 3, 2, 1)))])
    surface_pair(M, f, z, level, lambda z, c: tail_uv(c, z / tip, 0), TAILPLANE)


def surface_pair(M, f, span, level, uv, paint, upright=False):
    """Both sides of a tail surface and its blunt trailing edge."""
    c = contour(level)[:: 2 if level == 0 else 1]
    half = len(c) // 2
    loft(M, f, span, c[: half + 1], "aircraft-wing", uv, paint, flip=upright)
    loft(M, f, span, c[half:], "aircraft-wing", uv, paint, flip=upright)
    if level < 2:
        a = f(np.asarray(span), np.full(len(span), -1.0))
        b = f(np.asarray(span), np.full(len(span), 1.0))
        colour = part("slate" if paint == SLATE else "wing")
        ring_strip(M, *((b, a) if upright else (a, b)), colour, closed=False)


def fin(M, level):
    from scipy.interpolate import PchipInterpolator

    t = s.table(s.SHAPE["fin"])
    lead, chord, tc = (PchipInterpolator(t["y"], t[k]) for k in ("xLeading", "chord", "tc"))
    foot, tip = t["y"][0], t["y"][-1]

    def f(y, c):
        xc, _, half = s.tail_section(c)
        yy = np.maximum(y, foot)
        close = np.sqrt(np.clip(1 - np.clip((y - tip + 0.06) / 0.06, 0, 1) ** 2, 0, 1))
        x = lead(yy) - xc * chord(yy)
        # Below the foot of the table the fin runs straight down into the falling tail cone.
        crown = s.outline(np.maximum(x, s.TAIL))[0] - 0.06
        low = np.clip((foot - y) / 1.0, 0, 1)
        h = y * (y >= foot) + (foot + (crown - foot) * low) * (y < foot)
        h = np.where((y < foot) & (crown > foot), foot - 0.4 * low, h)
        # A small fillet where it meets the body.
        above = np.clip((h - crown - 0.06) / 0.22, 0, 1)
        fillet = 0.16 * (1 - np.sqrt(np.clip(1 - (1 - above) ** 2, 0, 1))) * np.clip(np.minimum(xc, 1 - xc) * 12, 0, 1)
        h = np.maximum(h, crown - 0.04)  # forward it must not reach through the lining of the cabin
        z = half * tc(yy) * chord(yy) * close + np.sign(c) * (0.004 * xc * close + fillet)
        return np.stack(np.broadcast_arrays(x, h, z), -1)

    y = np.concatenate([np.linspace(foot - 1, foot - 0.02, lod(level, 14, 8, 5, 2)), np.linspace(foot, 4.4, lod(level, 14, 10, 6, 3)), np.linspace(4.8, 10.5, lod(level, 10, 6, 4, 2)), np.linspace(10.75, tip - 0.07, lod(level, 14, 8, 5, 2)), tip - 0.06 + 0.06 * np.sin(np.linspace(0, UP, lod(level, 4, 3, 2, 1)))])
    surface_pair(M, f, y, level, lambda y, c: tail_uv(c, np.clip((y - 1.78) / (tip - 1.78), 0, 1), 1032), SLATE, True)


def tail_cone(M, level):
    """Outlet of the auxiliary power unit: a bare ring and a dark pipe."""
    top, low, half, mid = (float(v) for v in s.outline(s.TAIL))
    a = np.linspace(0, 2 * np.pi, lod(level, 25, 13, 9))
    ring = lambda x, k: np.stack([np.full_like(a, x), (top + low) / 2 + k * (top - low) / 2 * np.sin(a), k * half * np.cos(a)], -1)  # noqa: E731
    steps = [(s.TAIL, 1.0, "metal"), (s.TAIL - 0.05, 0.94, "metal"), (s.TAIL - 0.052, 0.84, "hot"), (s.TAIL + 0.1, 0.8, "soot"), (s.TAIL + 0.6, 0.75, "dark")]
    for (x0, k0, f), (x1, k1, _) in zip(steps, steps[1:]):
        ring_strip(M, ring(x0, k0), ring(x1, k1), part(f), closed=False)
    cap(M, ring(s.TAIL + 0.6, 0.75)[:-1], (-1, 0, 0), part("dark"))


# ── Engine, in its own axes: a behind the lip, h up, b to starboard ────────────
def along(block, column="r"):
    from scipy.interpolate import CubicSpline, PchipInterpolator  # noqa: F401

    t = s.table(block, "rows")
    return PchipInterpolator(t["a"], t[column]) if np.all(np.diff(t["a"]) > 0) else PchipInterpolator(t["a"][::-1], t[column][::-1])


E = s.SHAPE["engine"]


def lean(a, h):
    """The plane of the lip leans: above, it lies further forward."""
    return a - np.tan(np.radians(E["lipTilt"]["value"])) * h * (1 - s.smoother(np.abs(a) / 1.35))


def turned(radius):
    """A surface of revolution from radius(a, angle). The angle runs from the bottom to starboard."""
    def f(a, w):
        r_ = radius(a, w)
        h, b = -r_ * np.cos(w), r_ * np.sin(w)
        return np.stack([-lean(a, h), h, b], -1)
    return f


_cowl = {k: None for k in ("rTop", "rSide", "rBottom")}


def cowl_outer(a, w):
    """Radius of the cowl, a root of the distance from the lip near the front."""
    from scipy.interpolate import make_smoothing_spline

    if _cowl["rTop"] is None:
        t = s.table(E["cowlOuter"], "rows")
        for k in _cowl:
            _cowl[k] = make_smoothing_spline(np.sqrt(t["a"]), t[k], lam=2e-5)
    q = np.sqrt(np.clip(a, 0, 5.8))
    up = -np.cos(w)
    top, side, low = (_cowl[k](q) for k in ("rTop", "rSide", "rBottom"))
    return side + np.where(up > 0, (top - side) * up**2, (low - side) * up**2)


def cowl_inner(a):
    t = s.table(E["cowlInner"], "rows")
    from scipy.interpolate import PchipInterpolator

    return PchipInterpolator(np.sqrt(t["a"]), t["r"])(np.sqrt(np.clip(a, 0, 5.8)))


def cowl_uv(a, w):
    row = ROWS_COWL[0] + 4 + (a + 0.5) / 6.4 * (ROWS_COWL[1] - 8)
    return w / (2 * np.pi), 1 - row / SIZE


def nacelle(M, level):
    around = np.linspace(0, 2 * np.pi, lod(level, 65, 49, 29))
    flex = float(s.flex(s.LIP[2]))
    q = np.linspace(0, 1, lod(level, 34, 22, 12))
    a = 5.8 * (0.55 * q**2.4 + 0.45 * q)
    loft(M, turned(cowl_outer), a, around, "aircraft-skin", cowl_uv, WHITE, flex)
    # The lip runs on inwards as bare metal, then comes the grey inlet and the lining of the fan.
    front = lod(level, [0, 0.004, 0.012, 0.03, 0.07, 0.13, 0.22, 0.34], [0, 0.02, 0.07, 0.34], [0, 0.07, 0.34])
    blend = lambda a, w: np.where(a < 0.02, cowl_inner(a) + (cowl_outer(0 * a, w) - cowl_inner(0 * a)) * (1 - a / 0.02) ** 2, cowl_inner(a))  # noqa: E731
    loft(M, turned(blend), front, around, "aircraft-skin", lambda a, w: cowl_uv(-a, w), BARE, flex, flip=True)
    for (a0, a1, k), finish in zip(((0.34, 1.12, lod(level, 6, 3, 2)), (1.12, 2.4, lod(level, 5, 3, 2)), (2.4, 5.8, lod(level, 8, 4, 2))), ("duct", "acoustic", "duct")):
        loft(M, turned(lambda a, w: cowl_inner(a) - 0.012 * s.smoother((a - 4.5) / 1.3)), np.linspace(a0, a1, k), around, part(finish), flex=flex, flip=True)
    rim = np.full_like(around, 5.8)
    ring_strip(M, turned(cowl_outer)(rim, around), turned(lambda a, w: cowl_inner(a) - 0.012)(rim, around), part("metal"), flex=flex, closed=False)
    if level == 0:
        strake(M, flex)


def strake(M, flex):
    """A small fin on the inner shoulder of the cowl."""
    w = np.radians(180 + 45)
    k = np.linspace(0, 1, 9)
    a = 1.75 + 1.35 * k
    r0 = cowl_outer(a, np.full_like(a, w))
    top = r0 + 0.34 * np.minimum(1, k * 1.35) ** 1.1 * (1 - 0.15 * k)
    d, side = np.array([-np.cos(w), np.sin(w)]), np.array([np.sin(w), np.cos(w)])
    rows = []
    for rr, half in ((r0 - 0.02, 0.016), (top, 0.004)):
        rows.append([np.column_stack([-lean(a, d[0] * rr), d[0] * rr + sgn * half * side[0], d[1] * rr + sgn * half * side[1]]) for sgn in (1, -1)])
    (l0, r0_), (l1, r1) = rows
    for p0, p1 in ((l0, l1), (r1, r0_), (l1, r1)):
        ring_strip(M, p0, p1, part("white"), flex=flex, closed=False)
        ring_strip(M, p1, p0, part("white"), flex=flex, closed=False)


def core(M, level):
    """Behind the fan: hub, guide vanes, cowl of the core with its nozzle, plug."""
    flex = float(s.flex(s.LIP[2]))
    around = np.linspace(0, 2 * np.pi, lod(level, 49, 25, 13))
    straight = lambda f: (lambda a, w: np.stack([-a, -f(a) * np.cos(w), f(a) * np.sin(w)], -1))  # noqa: E731
    from scipy.interpolate import PchipInterpolator

    hub = PchipInterpolator([1.72, 2.1, 2.6], [0.44, 0.72, 0.9])
    loft(M, straight(hub), np.linspace(1.72, 2.6, lod(level, 6, 3, 2)), around, part("acoustic"), flex=flex)
    cowl, inner, plug = along(E["coreCowl"]), along(E["coreNozzleInner"]), along(E["plug"])
    loft(M, straight(cowl), np.linspace(2.6, 5.0, lod(level, 9, 5, 3)), around, part("duct"), flex=flex)
    loft(M, straight(cowl), np.linspace(5.0, 6.6, lod(level, 10, 5, 3)), around, part("hot"), flex=flex)
    ring = lambda a, r_: np.stack([np.full_like(around, -a), -r_ * np.cos(around), r_ * np.sin(around)], -1)  # noqa: E731
    ring_strip(M, ring(6.6, 0.72), ring(6.6, 0.705), part("metal"), flex=flex, closed=False)
    loft(M, straight(inner), np.linspace(5.8, 6.6, lod(level, 5, 3, 2)), around, part("soot"), flex=flex, flip=True)
    loft(M, straight(plug), 5.9 + 1.85 * np.linspace(0, 1, lod(level, 15, 8, 5)) ** 0.9, around, part("hot"), flex=flex)
    vent = float(plug(7.75))
    ring_strip(M, ring(7.75, vent), ring(7.75, vent * 0.8), part("metal"), flex=flex, closed=False)
    ring_strip(M, ring(7.75, vent * 0.8), ring(7.6, vent * 0.7), part("dark"), flex=flex, closed=False)
    ring_strip(M, ring(7.6, vent * 0.7), ring(7.6, 0.001), part("dark"), flex=flex, closed=False)
    ring_strip(M, ring(5.85, 0.77), ring(5.85, 0.5), part("dark"), flex=flex, closed=False)
    # Nobody sees through the engine: a dark wall behind the fan, and one before the vanes.
    ring_strip(M, ring(2.2, 1.475)[::-1], ring(2.2, 0.72)[::-1], part("panel"), flex=flex, closed=False)
    ring_strip(M, ring(2.22, 1.475), ring(2.22, 0.72), part("panel"), flex=flex, closed=False)
    g = E["fan"]["guideVanes"]
    if level < 2:
        for k in range(0, g["count"], 1 if level == 0 else 2):
            w = 2 * np.pi * k / g["count"]
            wide = 1 if level == 0 else 2
            d, side = np.array([0, -np.cos(w), np.sin(w)]), np.array([0, np.sin(w), np.cos(w)])
            vane = lambda q, r_: (-(g["a"] + (q - 0.5) * g["chord"])) * np.array([1, 0, 0]) + r_ * d + side * (0.09 * (q - 0.5) ** 2 * 4 - 0.05 * q) * wide  # noqa: B023,E731
            p = np.array([[vane(q, r_) for r_ in (g["rInner"] - 0.06, g["rOuter"])] for q in (0, 0.33, 0.67, 1)])
            for grid in (p, p[:, ::-1]):
                M.add(grid, grid_normals(grid).reshape(-1, 3), part("duct")[1], s.quads(4, 2), "aircraft-parts", flex=flex)
    else:
        ring_strip(M, ring(2.45, 1.47)[::-1], ring(2.45, 0.8)[::-1], part("acoustic"), flex=flex, closed=False)
        ring_strip(M, ring(2.5, 1.47), ring(2.5, 0.8), part("dark"), flex=flex, closed=False)


def pylon(M, level):
    flex = float(s.flex(s.LIP[2]))
    side = np.array(E["pylon"]["side"], float)
    end = int(np.argmax(side[:, 0]))
    from scipy.interpolate import PchipInterpolator

    top = PchipInterpolator(side[: end + 1, 0], side[: end + 1, 1])
    low = side[end:][::-1]
    low = np.vstack([[side[0]], low]) if low[0, 0] > side[0, 0] else low
    from scipy.interpolate import make_smoothing_spline

    low = make_smoothing_spline(low[:, 0], low[:, 1], lam=0.02)
    t = s.table(E["pylon"]["halfWidth"], "rows")
    width = PchipInterpolator(t["a"], t["w"])

    def f(a, w):
        hi, lo = top(a), low(a) - 0.05 * np.clip((6 - a) / 2, 0, 1)
        mid, half = (hi + lo) / 2, np.maximum((hi - lo) / 2, 1e-3)
        c, d = np.cos(w), np.sin(w)
        e = 0.62
        return np.stack([-a + 0 * w, mid + half * np.sign(d) * np.abs(d) ** e, width(a) * np.sign(c) * np.abs(c) ** e], -1)

    q = np.linspace(0, 1, lod(level, 46, 22, 11, 6))
    a = 1.45 + 10.7 * (0.35 * q**2 + 0.65 * q)
    w = np.linspace(-UP, 3 * UP, lod(level, 29, 19, 13, 5)) + 1e-4
    uv = lambda a, w: ((4 + (a - 1.45) / 10.8 * 1008) / SIZE, 1 - (1812 + (0.5 - 0.5 * np.sin(w)) * 224) / SIZE)  # noqa: E731
    loft(M, f, a, w, "aircraft-wing", uv, PYLON, flex)


def fan(level):
    """The fan turns about x, its middle is the origin. Anticlockwise seen from the front: about +x."""
    from scipy.interpolate import PchipInterpolator

    M = s.Mesh("fan")
    F = E["fan"]
    t = s.table(F, "rows")
    at = {k: PchipInterpolator(t["r"], t[k]) for k in ("chord", "staggerDeg", "camberDeg", "thickness", "sweepBack", "lean")}
    if level == 2:
        around = np.linspace(0, 2 * np.pi, 19)
        ring = lambda a, r_: np.stack([np.full_like(around, s.FAN_A - a), -r_ * np.cos(around), r_ * np.sin(around)], -1)  # noqa: E731
        ring_strip(M, ring(1.7, 1.445)[::-1], ring(1.55, 0.41)[::-1], part("acoustic"), closed=False)
    else:
        rr = np.linspace(0.405, 1.445, lod(level, 13, 6))
        q = 0.5 - 0.5 * np.cos(np.linspace(0, np.pi, lod(level, 10, 4)))

        def blade(r_, k):
            """k from −1 (trailing edge, back) over 0 (leading edge) to 1 (trailing edge, front side)."""
            x = np.abs(k)
            chord, stagger, camber = at["chord"](r_), np.radians(at["staggerDeg"](r_)), np.radians(at["camberDeg"](r_))
            # Line of camber as an arc: its direction turns by the camber from the front to the rear.
            angle = stagger + camber * (0.5 - x)
            back_ = chord * np.where(camber > 1e-3, (np.sin(stagger + camber / 2) - np.sin(angle)) / camber, x * np.cos(stagger))
            turn = chord * (np.cos(angle) - np.cos(stagger + camber / 2)) / camber
            h = np.sign(k) * at["thickness"](r_) * 1.2 * np.sqrt(np.clip(x, 0, 1)) * (1 - x) ** 0.8
            axial = chord * np.cos(stagger) / 2 - at["sweepBack"](r_) - back_
            swing = -turn + chord * np.sin(stagger) / 2 + at["lean"](r_)
            axial = axial + h * np.sin(angle)
            swing = swing - h * np.cos(angle)
            w = swing / r_
            return np.stack([axial, r_ * np.cos(w), r_ * np.sin(w)], -1)

        one = s.Mesh("blade")
        loft(one, blade, rr, -q[::-1], part("titanium"))
        loft(one, blade, rr, q, part("titanium"))
        for k in range(F["blades"]):
            w = 2 * np.pi * k / F["blades"]
            turn = np.array([[1, 0, 0], [0, np.cos(w), -np.sin(w)], [0, np.sin(w), np.cos(w)]])
            M.take(one.moved(turn, np.zeros(3)))
    sp = np.array(F["spinner"]["rows"])
    prof = PchipInterpolator(np.sqrt(sp[:, 0] - 0.78), sp[:, 1])
    cone = lambda a, w: np.stack([s.FAN_A - a, -prof(np.sqrt(np.maximum(a - 0.78, 0))) * np.cos(w), prof(np.sqrt(np.maximum(a - 0.78, 0))) * np.sin(w)], -1)  # noqa: E731
    around = np.linspace(0, 2 * np.pi, lod(level, 37, 19, 11))
    loft(M, cone, 0.78 + 0.82 * np.linspace(0.0, 1, lod(level, 14, 7, 4)) ** 1.8, around, part("spinner"))
    hub = lambda a, w: np.stack([s.FAN_A - a, -0.435 * np.cos(w), 0.435 * np.sin(w)], -1)  # noqa: E731
    loft(M, hub, [1.6, 1.8], around, part("spinner"))
    if level < 2:
        # One painted comma shows that it turns.
        k = np.linspace(0, 1, lod(level, 33, 13))
        w = k * 1.45 * np.pi
        a = 0.95 + 0.36 * k
        width = 0.062 * np.sin(np.pi * np.clip(k, 0.02, 0.98)) ** 0.7
        grid = np.stack([cone(a - width, w), cone(a, w), cone(a + width, w)]) * [1, 1.004, 1.004] + [0.0012, 0, 0]
        n = grid_normals(grid)
        outwards = np.sign((n * grid * [0, 1, 1]).sum(-1).mean())
        M.add(grid, n * outwards, part("white")[1], s.quads(3, len(k))[:, :: int(outwards)], "aircraft-parts")
    return M


# ── What sits on the skin ──────────────────────────────────────────────────────
def radome(level=0):
    """The shell over the antenna. Its origin is the point of the crown below its middle.

    Shape, seal, screws and strips are those of build_antennas.py, which draws the same cover with
    everything below it: in the tour the one takes the place of the other in a single frame."""
    import build_antennas as steered

    M = s.Mesh("radome" + ("", "-mid", "-low")[level])
    if level:
        k = lod(level, None, [0.0, 0.3, 0.55, 0.75, 0.88, 0.96, 1.0], [0.0, 0.5, 0.85, 1.0])
        k, w = np.meshgrid(k, np.linspace(0, 2 * np.pi, lod(level, 0, 25, 13)), indexing="ij")
        M.add(steered.radome_point(k, w), steered.radome_normal(k, w), part("cover")[1], s.quads(*k.shape), "aircraft-parts")
        return M
    p, t = steered.mesh_disc(1, [], False)
    k, w = np.hypot(*p.T), np.arctan2(p[:, 1], p[:, 0])
    M.add(steered.disc_place(*p.T, np.zeros(len(p))), steered.radome_normal(k, w), part("cover")[1], t[:, ::-1], "aircraft-parts")
    # Its inside, which throws the shadow.
    inside = lambda k, w: steered.radome_point(k, w) - steered.radome_normal(k, w) * steered.SHELL  # noqa: E731
    loft(M, inside, [0.02, 0.35, 0.6, 0.8, 0.92, 0.99], np.linspace(0, 2 * np.pi, 33), part("lining"), flip=True)
    # The bead of sealant in the joint with the skin.
    n = 80
    w = np.arange(n) * 2 * np.pi / n
    edge = steered.disc_place(np.cos(w), np.sin(w), np.zeros(n))
    away = steered.radome_normal(np.full(n, 0.9995), w)
    flat = away * [1, 0, 1]
    flat /= np.linalg.norm(flat, axis=1, keepdims=True)
    foot = lambda out, up: (lambda q: np.column_stack([q[:, 0], steered.ground_y(q[:, 0], q[:, 2]) + up, q[:, 2]]))(edge + flat * out)  # noqa: E731
    lip = steered.lip_line(w, 0.020)
    rows = np.stack([foot(0.009, 0.0006), foot(0.0082, 0.0035), foot(0.0045, 0.0085), lip + away * 0.0022, lip])
    sides = np.cross(np.roll(rows[1:], -1, 1) - np.roll(rows[1:], 1, 1), rows[:-1] - rows[1:])
    sides /= np.linalg.norm(sides, axis=2, keepdims=True)
    round_ = np.concatenate([sides[:1], sides[:-1] + sides[1:], sides[-1:]])
    M.add(rows, round_, part("bead")[1], s.quads(len(rows), n, wrap=True)[:, ::-1], "aircraft-parts")
    # Strips that lead lightning to the metal below, the screws, and the openings that let the air out.
    for w in steered.STRIPS:
        k = np.concatenate([np.linspace(0.3, 0.93, 300), 1 - np.geomspace(0.07, 1e-5, 300)])
        p = steered.radome_point(k, np.full(600, w))
        k, p = (q[p[:, 1] > steered.skin_y(p[:, 2]) + 0.024] for q in (k, p))
        n = steered.radome_normal(k, np.full(len(k), w))
        way = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1) + 0.5 * np.linalg.norm(np.diff(n, axis=0), axis=1))])
        k = np.interp(np.linspace(0, way[-1], 30), way, k)
        p, n = steered.radome_point(k, np.full(30, w)), steered.radome_normal(k, np.full(30, w))
        band(M, p + n * 0.0012, n, 0.0082, "strap")
    studs(M, *steered.screw_line(), 0.0054, 0.0006, 8, "screw")
    for side in (-1, 1):
        w = side * np.radians(np.linspace(101, 121, 8))
        p, k = steered.lip_line(w, 0.044, True)
        studs(M, p, steered.radome_normal(k, w), 0.0122, 0.0009, 12, "vent")
    # The joints of the piece that is cut out when the cover opens: a hair wide.
    for step in (0.0, -0.024):
        q = steered.window(step)[::3]
        q = np.vstack([q, q[:1]])
        n = steered.radome_normal(np.hypot(*q.T), np.arctan2(q[:, 1], q[:, 0]))
        band(M, steered.disc_place(*q.T, np.zeros(len(q))) + n * 0.0006, n, 0.0012, "cut")
    return M


def band(M, line, n, width, finish):
    """A thin ribbon along a line that lies on a surface with the normals `n`."""
    side = np.cross(n, np.gradient(line, axis=0))
    side *= width / 2 / np.linalg.norm(side, axis=1, keepdims=True)
    m = len(line)
    M.add(np.concatenate([line + side, line - side]), np.concatenate([n, n]), part(finish)[1], quads_up(m), "aircraft-parts")


def quads_up(m):
    i = np.arange(m - 1)
    return np.concatenate([np.stack([i, i + m, i + m + 1], -1), np.stack([i, i + m + 1, i + 1], -1)])


def studs(M, at, n, radius, height, sides, finish):
    """Many flat round heads at once."""
    u = np.cross(n, np.where(np.abs(n[:, :1]) < 0.9, [[1.0, 0, 0]], [[0, 0, 1.0]]))
    u /= np.linalg.norm(u, axis=1, keepdims=True)
    v = np.cross(n, u)
    a = np.arange(sides) * 2 * np.pi / sides
    ring = np.cos(a)[None, :, None] * u[:, None] + np.sin(a)[None, :, None] * v[:, None]
    p = (at + n * height)[:, None] + radius * ring
    fan_ = np.stack([np.zeros(sides - 2, int), np.arange(1, sides - 1), np.arange(2, sides)], -1)
    M.add(p.reshape(-1, 3), np.repeat(n, sides, 0), part(finish)[1], (fan_[None] + sides * np.arange(len(at))[:, None, None]).reshape(-1, 3), "aircraft-parts")


def disc(M, at, n, radius, height, sides, finish, slope=1.0):
    """A low round head on a surface."""
    n = np.asarray(n, float)
    u = np.cross(n, [0.3, 0.1, 0.9] if abs(n[2]) < 0.8 else [1, 0, 0])
    u /= np.linalg.norm(u)
    v = np.cross(n, u)
    a = np.linspace(0, 2 * np.pi, sides + 1)[:-1]
    low = at + radius * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v)
    up = at + n * height + slope * radius * 0.92 * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v)
    ring_strip(M, low, up, part(finish))
    cap(M, up, n, part(finish))


def radome_plate():
    """The plate that carries the antenna: it stands on seven lugs and leaves the cables their way down.

    It is seen only where the cover is missing, so it is plain. Its outline keeps clear of the cover."""
    import build_antennas as steered
    import shapely

    M = s.Mesh("radome-plate")
    d = json.loads(LAYOUT.read_text())["radome"]
    top, under = d["plate"]["top"], d["plate"]["top"] - 0.014
    rim = shapely.Polygon(steered.rim_at(top)[:, [0, 2]]).buffer(-0.012)
    out = steered.along(shapely.geometry.polygon.orient(rim).exterior, rim.exterior.length / 48)
    holes = [rounded_rect(o["length"], o["width"], 0.04, 5) + [o["at"][0] - d["at"][0], o["at"][2]] for o in d["openings"]]
    flat = lambda q, y: np.column_stack([q[:, 0], np.broadcast_to(y, len(q)), q[:, 1]])  # noqa: E731
    grid = np.stack(np.meshgrid(np.linspace(-0.9, 0.95, 5), np.linspace(-0.3, 0.3, 3)), -1).reshape(-1, 2)
    v, t = tessellate((-2, -2), (2, 2), [(out, True), *((h, True) for h in holes)], grid, 0.08)
    c = v[t].mean(1)
    keep = shapely.contains_xy(shapely.Polygon(out, holes), c[:, 0], c[:, 1])
    M.add(flat(v, top), (0, 1, 0), part("edge")[1], t[keep][:, ::-1], "aircraft-parts")
    M.add(flat(v, under), (0, -1, 0), part("edge")[1], t[keep], "aircraft-parts")
    ring_strip(M, flat(out, top), flat(out, under), part("edge"))
    for hole in holes:
        # A collar around the cut in the skin, with the dark way down.
        skin_y = lambda q: steered.skin_y(q[:, 1])  # noqa: E731
        wide = (hole - hole.mean(0)) * 1.12 + hole.mean(0)
        ring_strip(M, flat(hole, under), flat(hole, top), part("edge"))
        ring_strip(M, flat(wide, under), flat(wide, skin_y(wide)), part("seal"))
        ring_strip(M, flat(hole, skin_y(hole) - 0.002), flat(hole, under), part("seal"))
    for x, z in d["lugs"]:
        disc(M, np.array([x, -0.03, z]), (0, 1, 0), 0.034, under + 0.03, 8, "metal", 1.08)
    return M


def blade(M, at, up, height, chord, level=0, paint="white", sweep=0.45, thick=0.09):
    """A blade antenna or drain mast: at, direction out of the skin, size."""
    up = np.asarray(up, float) / np.linalg.norm(up)
    side = np.cross([1.0, 0, 0], up)

    def f(k, c):
        x, _, half = s.tail_section(c)
        close = np.sqrt(np.clip(1 - np.clip((k - 0.94) / 0.06, 0, 1) ** 2, 0.002, 1))
        # The corner in front is round, the one behind a little.
        bow = 1 - np.sqrt(np.clip(1 - np.clip((k - 0.8) / 0.2, 0, 1) ** 2, 0, 1))
        now = chord * (1 - 0.45 * k)
        dx = chord / 2 - height * sweep * k * 1.2 - x * now - (0.42 * (1 - x) - 0.12 * x) * now * bow
        return at + dx[..., None] * [1.0, 0, 0] + (height * k - 0.02 * (k == 0))[..., None] * up + (half * thick * chord * close)[..., None] * side

    c = contour(2)[:: lod(level, 1, 2)]
    loft(M, f, np.array([0, 0.5, 0.8, 0.9, 0.96, 0.99, 1.0]) if level == 0 else np.array([0, 1.0]), c, part(paint), flip=True)
    if level == 0 and height > 0.25:
        # The foot, with its edge bedded in sealant.
        q = rounded_rect(chord * 1.16, thick * chord * 2.6, thick * chord * 1.3, 6)
        low, rim = (at + q[:, :1] * g * [1.0, 0, 0] + q[:, 1:] * g * side + h * up for g, h in ((1.0, -0.003), (0.97, 0.006)))
        ring_strip(M, rim, low, part("bead"))
        cap(M, rim[::-1], up, part(paint))


def ground_antennas():
    """The antennas for networks on the ground: the blade of build_antennas.py, size and shape, in fewer triangles."""
    M = s.Mesh("antenna-ground")
    n, length, width, height, foot, tip = 32, 0.383, 0.115, 0.198, 0.011, 0.024
    a = np.arange(n) * 2 * np.pi / n

    def oval(half, wide, power, ahead=0.0):
        c, q, e = np.cos(a), np.sin(a), 2 / power
        return np.column_stack([np.sign(c) * np.abs(c) ** e * half + ahead, np.sign(q) * np.abs(q) ** e * wide])

    def blade_ring(h, g, gz=None):
        away = 0.02 * max(h - 0.03, 0) / height
        q = oval(0.134 - away - g * 1.15, max(0.0235 - 0.1 * away - (g if gz is None else gz), 0.0004), 2.45, 0.004 - 0.022 * (h / height) ** 1.15)
        return np.column_stack([q[:, 0], np.full(n, -h), q[:, 1]])

    def foot_ring(y, g, power=1.75):
        q = oval(length / 2 - g, width / 2 - g, power)
        return np.column_stack([q[:, 0], y + 2.94 - np.sqrt(2.94**2 - q[:, 1] ** 2), q[:, 1]])

    round_tip = [(height - tip + tip * np.sin(t), tip * (1 - np.cos(t))) for t in np.radians([0, 25, 48, 68, 83])]
    blade_ = [blade_ring(h, -g) for h, g in ((foot, 0.011), (foot + 0.0022, 0.006), (foot + 0.012, 0.0), (0.1, 0.0))]
    blade_ += [blade_ring(h, g, g * 0.97) for h, g in round_tip]
    foot_ = [foot_ring(0.004, 0.0), foot_ring(-foot * 0.8, 0.0012), foot_ring(-foot, 0.0042)]
    for at in (np.array(a["at"]) for a in json.loads(LAYOUT.read_text())["antennas"] if a["name"].startswith("ground")):
        for rings, finish in ((foot_, "cover"), ([foot_[-1], blade_[0]], "cover"), (blade_, "cover"), ([foot_ring(0.002, -0.003), foot_ring(-0.0022, 0.0006)], "bead")):
            p = np.stack(rings)
            along_, around = np.gradient(p, axis=0), np.roll(p, -1, 1) - np.roll(p, 1, 1)
            M.add(p + at, np.cross(around, along_), part(finish)[1], s.quads(len(p), n, wrap=True), "aircraft-parts")
        cap(M, blade_[-1] + at, (0, -1, 0), part("cover"))
        spots = np.array([(i * x, -foot + (2.94 - np.sqrt(2.94**2 - z * z)), k * z) for x, z in ((0.164, 0.0), (0.121, 0.0295), (0.045, 0.043)) for i in (-1, 1) for k in ((-1, 1) if z else (1,))])
        studs(M, spots + at, np.broadcast_to([0.0, -1, 0], spots.shape), 0.006, 0.0006, 8, "screw")
    return M


def dome(M, at, up, radius, height, finish, level=0, long=1.0, flex=0.0):
    up = np.asarray(up, float) / np.linalg.norm(up)
    ahead = np.array([1.0, 0, 0]) - up[0] * up
    ahead /= np.linalg.norm(ahead)
    side = np.cross(ahead, up)

    def f(k, w):
        r_ = radius * np.cos(k)
        return at + (r_ * long * np.cos(w))[..., None] * ahead - (r_ * np.sin(w))[..., None] * side + (height * np.sin(k))[..., None] * up

    loft(M, f, np.linspace(0, UP, lod(level, 6, 3)), np.linspace(0, 2 * np.pi, lod(level, 17, 9)), part(finish), flex=flex)


def small_parts(M, level):
    """Antennas, lights and probes that belong to both sides or to the plane of symmetry."""
    for a in json.loads(LAYOUT.read_text())["antennas"]:
        if a["name"].startswith("ground"):
            continue
        at, h = np.array(a["at"]), a["height"]
        if abs(h) < 0.05:
            dome(M, at - [0, 0.004, 0], (0, 1, 0), 0.09, h + 0.004, "white", level, 1.3)
        else:
            blade(M, at, (0, np.sign(h), 0), abs(h), a["chord"], level)
    for x in (4.9, -1.2):
        top = x > 0
        y = float(s.outline(x)[0]) if top else float(FAIRING.point(np.float64(x), np.float64(0.0))[1])
        up = (0, 1 if top else -1, 0)
        disc(M, np.array([x, y - (0.006 if top else -0.006), 0]), up, 0.1, 0.025, lod(level, 20, 8), "grey")
        dome(M, np.array([x, y + (0.018 if top else -0.018), 0]), up, 0.07, 0.085, "red", level)
    # White light at the very end of the tail.
    dome(M, np.array([s.TAIL + 0.15, float(s.outline(s.TAIL + 0.15)[0]) - 0.01, 0]), (-0.4, 1, 0), 0.05, 0.05, "lens", level)
    if level:
        return
    crown_rivets(M)
    for x, h in ((14.2, 0.2), (-14.6, 0.2)):
        blade(M, np.array([x, float(s.outline(x)[1]), 0.35]), (0, -1, 0.1), h, 0.16, 0, "edge", 0.6)


def side_parts(M, level, starboard):
    """Probes, handles and lights on one side of the fuselage, drawn for starboard."""
    if level:
        return
    for x, y, kind in ((29.25, -0.62, "pitot"), (29.05, -0.95, "pitot"), (28.2, -0.75, "vane"), (27.6, -1.1, "static")):
        q = on_side(np.float64(x), np.float64(y))
        p, n = skin_at(q), skin_normal(q)
        if kind == "pitot":
            post(M, p, n, 0.11, 0.09, "edge")
            tube(M, p + n * 0.105 + [0.17, 0, 0], p + n * 0.105 - [0.04, 0, 0], 0.011, 8, "metal")
        elif kind == "vane":
            disc(M, p - n * 0.002, n, 0.045, 0.006, 16, "edge")
            post(M, p, n, 0.075, 0.07, "seal")
        else:
            disc(M, p - n * 0.003, n, 0.06, 0.004, 18, "edge")
    # Strips that lead lightning over the nose cone.
    for t in np.radians((-62, -24, 12, 48, 78)):
        x = np.linspace(31.72, 31.02, 8)
        loft(M, lambda u, v: s.skin(u, v, 0.003), x[::-1], [t - 0.004, t + 0.004], part("edge"))
    # The wiper lies along the lower edge of the front pane, its arm below it.
    def beside(z, up):
        x = 30.537 - 0.424 * (z - 0.045) - up
        return np.array([x, np.arccos(z / float(s.outline(x)[2])) * R])

    edge = [skin_at(beside(z, 0.045), 0.006) for z in (0.14, 0.34, 0.54, 0.72)]
    for p, q in zip(edge, edge[1:]):
        tube(M, p, q, 0.006, 6, "seal")
    foot, knee, hold = skin_at(beside(0.8, -0.07), 0.0), skin_at(beside(0.76, -0.05), 0.02), skin_at(beside(0.42, 0.03), 0.016)
    tube(M, foot, knee, 0.012, 6, "gap")
    tube(M, knee, hold, 0.006, 6, "gap")
    for _, x in s.DOORS:
        # The handle lies in a shallow tray in the rear half of the door.
        y = s.FLOOR + 1.02
        o = rounded_rect(0.3, 0.13, 0.03, 3)
        q = on_side(x - 0.17 + o[:, 0], y + o[:, 1])
        p, n = skin_at(q, 0.0012), skin_normal(q)
        inner = p * 1.0 - (p - p.mean(0)) * [0.05, 0.1, 0] + n * 0.0
        ring_strip(M, p, inner, part("line"))
        cap(M, inner, n.mean(0), part("grey"))
        bar = [skin_at(on_side(np.float64(x - 0.17 + d), np.float64(y)), 0.01) for d in (0.11, -0.11)]
        tube(M, bar[0], bar[1], 0.016, 8, "mark")
        # Hinge covers at the front edge.
        for dy in (-0.45, 0.45):
            q = on_side(np.float64(x + 0.57), np.float64(y + dy))
            p = skin_at(q)
            tube(M, p + [0, 0.09, 0], p - [0, 0.09, 0], 0.012, 8, "white")


def post(M, at, n, height, chord, finish):
    blade(M, at, n, height, chord, 1, finish, 0.35, 0.16)


def tube(M, a, b, radius, sides, finish, flex=0.0, tip=1.0):
    """A thin rod from a to b."""
    a, b = np.asarray(a, float), np.asarray(b, float)
    d = (b - a) / np.linalg.norm(b - a)
    u = np.cross(d, [0, 1, 0] if abs(d[1]) < 0.9 else [0, 0, 1])
    u /= np.linalg.norm(u)
    v = np.cross(d, u)
    w = np.linspace(0, 2 * np.pi, sides + 1)[:-1]
    ring = radius * (np.cos(w)[:, None] * u + np.sin(w)[:, None] * v)
    n = np.concatenate([ring, ring]) / radius
    i = np.arange(sides)
    j = (i + 1) % sides
    faces = np.concatenate([np.stack([i, j, j + sides], -1), np.stack([i, j + sides, i + sides], -1)])
    M.add(np.concatenate([a + ring, b + ring * tip]), n, part(finish)[1], faces, "aircraft-parts", flex=flex)
    if sides > 4:
        cap(M, (a + ring)[::-1], -d, part(finish), flex=flex)
        cap(M, b + ring * tip, d, part(finish), flex=flex)


def wing_parts(M, level):
    """Lights at the tip, static wicks at the trailing edge, small vanes on the upper side."""
    def lamp(z, c):
        e = 1e-3
        p = s.wing_point(c, z)
        n = np.cross(s.wing_point(c + e, z) - s.wing_point(c - e, z), s.wing_point(c, z + e) - s.wing_point(c, z - e))
        n /= np.linalg.norm(n, axis=-1, keepdims=True)
        return p + n * 0.004

    # A glass cover in the line of the leading edge.
    loft(M, lamp, np.linspace(30.28, 30.62, lod(level, 5, 3, 2)), np.linspace(-0.2, 0.26, lod(level, 11, 7, 4)), part("green"), flex=lambda p: s.flex(p[..., 2]))
    if level:
        return
    for z in (20.6, 21.8, 23.0, 24.2, 25.4, 26.6, 27.8, 29.0, 30.1):
        p = s.wing_point(np.array([-1.0]), np.array([z]))[0]
        tube(M, p + [0.01, 0.004, 0], p + [-0.17, -0.004, 0], 0.0035, 3, "seal", float(s.flex(z)), 0.5)
    for z in np.arange(13.4, 24.5, 0.55):
        p, q = (s.wing_point(np.array([c]), np.array([z]))[0] for c in (0.47, 0.52))
        d = (q - p) / np.linalg.norm(q - p)
        turn = np.array([d[0], d[1], d[2] + 0.33])
        a, b, up = p, p + turn * 0.075, np.array([0, 0.026, 0])
        for sgn in (1, -1):
            n = sgn * np.cross(turn, up) / np.linalg.norm(np.cross(turn, up))
            tri = np.array([a, b, b + up, a + up * 0.35])
            f = [[0, 1, 2], [0, 2, 3]] if sgn > 0 else [[0, 2, 1], [0, 3, 2]]
            M.add(tri, n, part("wing")[1], f, "aircraft-parts", flex=float(s.flex(z)))


def tail_parts(M):
    t, f = s.table(s.SHAPE["tailplane"]), s.table(s.SHAPE["fin"])
    for z in (6.6, 7.6, 8.6, 9.3):
        x = np.interp(z, t["z"], t["xLeading"] - t["chord"])
        for side in (1, -1):
            p = np.array([x, np.interp(z, t["z"], t["y"]) + 0.02, z * side])
            tube(M, p + [0.01, 0, 0], p - [0.17, 0, 0], 0.0035, 3, "seal", tip=0.5)
    for y in (8.4, 9.4, 10.4, 11.2):
        x = np.interp(y, f["y"], f["xLeading"] - f["chord"])
        tube(M, (x + 0.01, y, 0), (x - 0.17, y, 0), 0.0035, 3, "seal", tip=0.5)


# ── Far away ───────────────────────────────────────────────────────────────────
def far():
    """The whole aircraft in one mesh of flat colours, for when it is a few dozen pixels long."""
    M = s.Mesh("aircraft-far")
    rows = np.array([31.9, 31.2, 30.0, 28.5, 26, 22, 10, -8, -14, -18])

    def body(u, t):
        # Rows of the front, then one on the line where the slate begins, then the tail.
        fold = np.where(t > UP, np.pi - t, t)
        line = rear_line(fold)
        x = np.interp(u, np.arange(10), rows)
        x = np.where(u > 9, rows[-1] + (line - rows[-1]) * (u - 9), x)
        x = np.where(u > 10, line + (s.TAIL - line) * (u - 10) / 4, x)
        p = s.skin(x, fold)
        return np.where((t > UP)[..., None], p * [1, 1, -1], p)

    low = float(s.angle_at(0.0, -1.5))
    for arc, finish in ((np.linspace(-UP, low, 4), "grey"), (np.linspace(low, np.pi - low, 9), "white"), (np.linspace(np.pi - low, 3 * UP, 4), "grey")):
        loft(M, body, np.arange(11), arc, part(finish))
        loft(M, body, np.arange(10, 15), arc, part("slate"))
    for side in (1, -1):
        # The row of windows as one band in their mean brightness.
        band = lambda u, k: s.skin(u, (0.18 + 0.155 * k), 0.03) * [1, 1, side]  # noqa: B023,E731
        loft(M, band, [-18.8, -14, -8, 10, 22, 24.5], [0, 1], part("duct"), flip=side > 0)
        glass = lambda u, k: s.skin(u, (0.62 + 0.42 * k), 0.015) * [1, 1, side]  # noqa: B023,E731
        loft(M, glass, [28.9, 30.3], [0, 1], part("pane"), flip=side > 0)
        half = s.Mesh("half")
        c = np.array([-1, -0.55, -0.2, 0, 0.2, 0.55, 1.0])
        w = lambda z, c: s.wing_point(c, z)  # noqa: E731
        loft(half, w, [2.4, 6.5, 11.2, 19, 27.4, 29.8, s.TIP - 0.05], c, part("wing"), flex=lambda p: s.flex(p[..., 2]))
        one = s.Mesh("engine")
        around = np.linspace(0, 2 * np.pi, 11)
        loft(one, turned(cowl_outer), [0, 0.3, 2.0, 4.2, 5.8], around, part("white"))
        loft(one, turned(lambda a, w: cowl_inner(a)), [0.0, 1.4], around, part("metal"), flip=True)
        ring = lambda a, r_: np.stack([np.full_like(around, -a), -r_ * np.cos(around), r_ * np.sin(around)], -1)  # noqa: E731
        cap(one, ring(1.4, 1.46)[:-1][::-1], (1, 0, 0), part("acoustic"))
        ring_strip(one, ring(5.75, 1.45), ring(5.75, 0.9), part("dark"), closed=False)
        ring_strip(one, ring(5.75, 0.98), ring(7.8, 0.02), part("hot"), closed=False)
        pylon(one, 3)
        m, lip = s.engine_frame(1)
        half.take(one.moved(m, lip, float(s.flex(s.LIP[2]))))
        tailplane(half, 3)
        M.take(half if side > 0 else half.mirrored("half"))
    fin(M, 3)
    d = json.loads(LAYOUT.read_text())["radome"]
    dome(M, np.array(d["at"]) - [0, 0.04, 0], (0, 1, 0), d["width"] / 2, d["height"], "white", 3, d["length"] / d["width"])
    # One material: what had a map takes the plain colour nearest to it.
    plain = {"aircraft-wing": "wing", "aircraft-skin": "white"}
    M.parts = [
        (v, n, np.broadcast_to(part("slate" if tuple(c[0]) == SLATE else plain[m])[1], uv.shape), np.full_like(c, 255), fl, f, "aircraft-parts")
        if m in plain else (v, n, uv, c, fl, f, m)
        for v, n, uv, c, fl, f, m in M.parts
    ]
    return M


# ── Maps ───────────────────────────────────────────────────────────────────────
def skin_sheet():
    """Skin of the fuselage between two joints, 12.2 m long, and the cowl of the engine below it."""
    S = s.Sheet(SIZE)
    half = np.pi * R
    P = s.Patch(ROWS_SKIN, SIZE, TILE, half, v0=-half / 2, wrap=True, seed=11)
    P.rough[:] = 0.27
    joints = [float(s.angle_at(FORE, s.CUT["high"])) * R, float(s.angle_at(FORE, s.CUT["low"])) * R, 1.16 * R, -0.62 * R, -1.15 * R]
    # Every panel has its own shade and gloss.
    edges = np.sort(np.array(joints + [-9, 9]))
    for i, (a, b) in enumerate(zip(edges, edges[1:])):
        inside = (P.v > a) & (P.v <= b)
        P.base[inside] *= 1 - 0.018 * P.random.random()
        P.rough[inside] += 0.05 * (P.random.random() - 0.5)
        # Overlap: the upper sheet lies on the lower one.
        P.h += 0.0009 * s.smoother((P.v - a) / 0.012 + 0.5) * (i > 0)
    for j in joints:
        P.gap(P.v - j, 0.006, 0.34, 0.0006)
        for d in (-0.028, 0.028, 0.056):
            P.rivets(P.u, P.v - j - d, 0.0305, 0.0055, 0.12)
    ends = np.minimum(P.u, TILE - P.u)
    P.gap(ends, 0.008, 0.45, 0.001)
    for d in (0.03, 0.06):
        P.rivets(P.v, ends - d, 0.0305, 0.0055, 0.12)
    # The frames show in the fasteners that hold them. Their trace in the sheet would be a slope of one step
    # of the normal map, and one step has ragged edges where the sun is reflected.
    across = np.abs((P.u + s.PITCH / 2) % s.PITCH - s.PITCH / 2)
    above = P.v > -2.3
    P.rivets(P.v, np.where(above, across, 9), 0.0305, 0.005, 0.07)
    # Access panels low on the body.
    for u, v, w, h, kind in ((1.6, -2.9, 0.5, 0.32, 1), (4.4, -3.4, 0.36, 0.36, 1), (7.3, -2.55, 0.3, 0.22, 1), (9.9, -3.2, 0.62, 0.4, 1), (3.1, -1.05, 0.2, 0.14, 0), (8.5, -0.95, 0.16, 0.16, 0)):
        d = P.box(u - w / 2, v - h / 2, u + w / 2, v + h / 2, 0.04)
        P.gap(d, 0.005, 0.4, 0.0006)
        if kind:
            P.rivets(P.u + P.v, d + 0.022, 0.04, 0.005, 0.2)
    grime(P, 0.018, below=-1.4)
    S.put(P, 0, 0)

    # Cowl: around it to the right from the bottom over starboard, forward is up.
    rows = ROWS_COWL[1]
    metres = 6.4 * rows / (rows - 8)
    C = s.Patch(rows, SIZE, 2 * np.pi * 1.9, metres, wrap=True, seed=5)
    a = metres - C.v - 0.5 - 0.5 * (metres - 6.4)
    C.rough[:] = 0.27
    joint = {j["a"] for j in E["joints"]}
    for j in sorted(joint)[:3]:
        C.gap(a - j, 0.008, 0.5, 0.001)
    around = C.u / 1.9
    for side, reach in ((0.0, (1.5, 5.8)), (np.pi, (1.5, 5.8))):
        d = np.abs((around - side + np.pi) % (2 * np.pi) - np.pi) * 1.9
        C.gap(np.where((a > reach[0]) & (a < reach[1]), d, 9), 0.01, 0.55, 0.001)
    # Latches below, small doors and grilles on the sides.
    for k in range(5):
        for w in (0.1, 2 * np.pi * 1.9 - 0.1):
            C.gap(C.box(w - 0.05, metres - 0.5 - (1.75 + 0.33 * k) - 0.09, w + 0.05, metres - 0.5 - (1.75 + 0.33 * k) + 0.09, 0.02), 0.005, 0.45)
    for w, x, dw, dx in ((2.0, 2.3, 0.28, 0.2), (3.7, 2.7, 0.2, 0.16), (8.4, 2.2, 0.3, 0.22), (9.8, 2.75, 0.16, 0.16), (2.9, 4.2, 0.16, 0.1)):
        C.gap(C.box(w - dw, metres - 0.5 - x - dx, w + dw, metres - 0.5 - x + dx, 0.05), 0.006, 0.45)
    for w, x in ((1.55, 1.95), (10.3, 1.95)):
        inside = C.box(w - 0.12, metres - 0.5 - x - 0.07, w + 0.12, metres - 0.5 - x + 0.07, 0.03) < 0
        slit = np.abs((C.v / 0.028) % 1 - 0.5) < 0.28
        C.base[inside & slit] *= 0.3
    lip = a < 0.55
    C.metal[lip] = 1
    C.base[lip] = 0.93
    C.rough[lip] = 0.2
    spin = C.noise(0.9, 0.006)
    C.rough[lip] += 0.018 * spin[lip]
    C.base[lip] *= 1 + 0.012 * spin[lip]
    # A little soot towards the nozzle, streaks along the flow.
    soot = s.smoother((a - 4.6) / 1.4) * (0.5 + 0.5 * np.clip(C.noise(0.1, 1.3) * 0.5 + 0.5, 0, 1))
    C.base *= 1 - 0.12 * soot * ~lip
    C.rough += 0.12 * soot
    grime(C, 0.014, None)
    S.put(C, ROWS_COWL[0], 0)
    return S


def grime(P, amount, below=None, along_u=True):
    """Fine dirt that the air draws out along the body, and a trace of it everywhere."""
    long, fine = (P.noise(0.9, 0.018), P.noise(0.12, 0.12)) if along_u else (P.noise(0.018, 0.9), P.noise(0.12, 0.12))
    cloud = P.noise(1.2, 0.8)
    # Streaks come in places, not everywhere.
    place = np.clip(0.35 + 0.5 * P.noise(2.2, 1.1), 0.1, 1.4)
    k = amount * (0.45 + 0.4 * np.clip(long, -1.2, 2.5) * place) + amount * 0.5 * cloud + amount * 0.2 * fine
    if below is not None:
        k = k * (0.5 + 1.3 * s.smoother((below - P.v) / 1.2 + 0.5))
    P.base *= np.clip(1 - np.clip(k, 0, 0.3), 0, 1)
    P.tint *= 1 - np.clip(k, 0, 0.3)[..., None] * np.array([0.0, 0.1, 0.28])
    P.rough += np.clip(k, 0, 0.2) * 1.1 + 0.012 * fine


def wing_sheet():
    """Upper and lower side of the wing, tail surfaces, fairing and pylon."""
    S = s.Sheet(SIZE)
    m = s.SHAPE["wingMovables"]
    movable = lambda key: np.array(m[key]["rows"], float)  # noqa: E731

    def wing_patch(rows, upper, seed):
        P = s.Patch(rows, SIZE, s.TIP, 1.0, seed=seed)
        z = P.u
        chord = s.wing(np.clip(z, 0, s.TIP))[2]
        P.dv = chord / rows
        share = 1 - P.v
        aft, ahead = share * chord, (1 - share) * chord
        P.rough[:] = 0.34
        dist = lambda a, b, across: np.hypot(np.maximum(np.maximum(a - z, z - b), 0), across)  # noqa: E731
        line = lambda a, b, da, db: np.interp(z, [a, b], [da, db])  # noqa: E731
        ends = lambda at, lo, hi, w: np.hypot(z - at, np.maximum(np.maximum(lo - w, w - hi), 0))  # noqa: E731
        # Sheets of the box between the spars, each a little different.
        k = 0
        for a, b in zip(np.arange(3, 30, 3.4), np.arange(6.4, 34, 3.4)):
            for lo, hi in ((0.0, 0.33), (0.33, 0.52), (0.52, 1.0)):
                pick = (z >= a) & (z < b) & (share >= lo) & (share < hi)
                P.base[pick] *= 1 - 0.03 * P.random.random()
                P.rough[pick] += 0.05 * (P.random.random() - 0.5)
                k += 1
        for x in (0.165, 0.33, 0.52):
            P.gap((share - x) * chord, 0.006, 0.22, 0.0004)
            P.rivets(z, (share - x) * chord - 0.03, 0.04, 0.007, 0.07)
        for x in np.arange(3.4, 30, 3.4):
            P.gap(ends(x, 0.165 * 0 + 0.6, 99, aft) + 9 * (ahead < 1.6), 0.006, 0.18, 0.0004)
        ribs = np.abs((z + 0.35) % 0.7 - 0.35)
        P.rivets(aft, np.where((share > 0.17) & (share < 0.66), ribs, 9), 0.04, 0.007, 0.05)
        shade = np.zeros_like(P.base)
        for a, b, da, db in movable("slats"):
            d = line(a, b, da, db) * (1 if upper else 0.34)
            P.gap(dist(a, b, aft - d), 0.013, 0.6, 0.0016)
            for e in (a, b):
                P.gap(ends(e, 0, np.interp(e, [a, b], [da, db]) * (1 if upper else 0.34), aft), 0.012, 0.55, 0.0014)
        deep = 0.0 if upper else 0.28
        for a, b, da, db in np.vstack([movable("flaps"), movable("ailerons")]):
            d = line(a, b, da, db)
            P.gap(dist(a, b, ahead - d - deep * (a < 19)), 0.014, 0.62, 0.0018)
            for e in (a, b):
                P.gap(ends(e, 0, np.interp(e, [a, b], [da, db]) + deep * (a < 19), ahead), 0.014, 0.62, 0.0018)
            inside = (z > a) & (z < b) & (ahead < d)
            P.base[inside] *= 0.975
            # Air carries dirt out of the gap.
            shade += inside * np.exp(-np.clip(d - ahead, 0, None) / 0.35)
        if upper:
            for a, b, da, db, _ in movable("spoilers"):
                d = line(a, b, da, db)
                hinge = np.interp(z, *np.vstack([movable("flaps")[:, [0, 2]], movable("flaps")[:, [1, 3]]])[np.argsort(np.r_[movable("flaps")[:, 0], movable("flaps")[:, 1]])].T)
                inside = (z > a) & (z < b) & (ahead > hinge) & (ahead < hinge + d)
                P.base[inside] *= 0.94 + 0.03 * P.random.random()
                P.gap(dist(a, b, ahead - hinge - d), 0.01, 0.5, 0.0012)
                for e in (a, b):
                    lo = np.interp(e, [3.2, 9.9, 10.0, 19.6], [1.55, 1.6, 1.6, 1.3])
                    P.gap(ends(e, lo, lo + np.interp(e, [a, b], [da, db]), ahead), 0.012, 0.55, 0.0014)
        else:
            # Oval covers of the tank, one between every second pair of ribs.
            for x in np.arange(4.4, 26, 0.7):
                for w in (0.425,) if x > 14 else (0.3, 0.46):
                    d = np.hypot((z - x) / 0.15, (share - w) * chord / 0.25)
                    P.gap((d - 1) * 0.15, 0.005, 0.4, 0.0005)
            streak = P.noise(0.05, 0.12)
            P.base *= 1 - 0.012 * np.clip(streak, 0, 2) * (share > 0.3)
        bare = share < (0.028 if upper else 0.02)
        P.metal[bare] = 1
        P.base[bare] = 1.0
        P.rough[bare] = 0.24
        P.gap((share - (0.028 if upper else 0.02)) * chord, 0.006, 0.3, 0.0005)
        P.base *= 1 - 0.1 * shade * (0.6 + 0.4 * np.clip(P.noise(0.08, 0.05), -1, 1)) * ~bare
        grime(P, 0.016, None, along_u=False)
        return P

    S.put(wing_patch(640, True, 21), 0, 0)
    S.put(wing_patch(560, False, 22), 648, 0)

    def tail_patch(seed, width, chord_of, hinge, at, kind):
        P = s.Patch(320, 1016, width, 1.0, seed=seed)
        z = at + P.u
        chord = chord_of(z)
        P.dv = chord / 320
        share = 1 - P.v
        P.rough[:] = 0.3
        ahead = (1 - share) * chord
        z0, z1, d = hinge
        P.gap(np.hypot(np.maximum(np.maximum(z0 - z, z - z1), 0), ahead - d * chord), 0.013, 0.6, 0.0016)
        for e in (z0, z1, *([z0 + (z1 - z0) * 0.52] if kind == "fin" else [])):
            P.gap(np.hypot(z - e, np.maximum(ahead - d * chord, 0)), 0.012, 0.55, 0.0014)
        for x in (0.12, 0.42):
            P.gap((share - x) * chord, 0.006, 0.22, 0.0004)
            P.rivets(z, (share - x) * chord - 0.03, 0.04, 0.007, 0.06)
        for x in np.arange(z0 + 1.1, z1, 2.1):
            P.gap(np.hypot(z - x, np.maximum(0.12 * chord - share * chord, 0) + 9 * (ahead < d * chord)), 0.006, 0.14, 0.0004)
        bare = share < 0.022
        P.metal[bare], P.base[bare], P.rough[bare] = 1, 1.0, 0.25
        grime(P, 0.012, None, along_u=False)
        return P

    t, f = s.table(s.SHAPE["tailplane"]), s.table(s.SHAPE["fin"])
    e, rud = s.SHAPE["tailplane"]["elevator"], s.SHAPE["fin"]["rudder"]
    S.put(tail_patch(31, t["z"][-1], lambda z: np.interp(z, t["z"], t["chord"]), (e["zFrom"], e["zTo"], e["depthShareOfChord"]), 0.0, "stab"), 1216, 4)
    S.put(tail_patch(32, f["y"][-1] - 1.78, lambda y: np.interp(y, f["y"], f["chord"]), (rud["yFrom"], rud["yTo"], rud["depthShareOfChord"]), 1.78, "fin"), 1216, 1032)
    # The edge of bare metal is too bright on the slate of the fin, whose paint the map multiplies.

    # Fairing: to the right forward, upwards from the keel to the edge, about 5.5 m.
    B = s.Patch(256, SIZE, FAIRING.x1 - FAIRING.x0, 5.5, u0=FAIRING.x0, seed=41)
    B.rough[:] = 0.36
    for x in (-5.8, -2.6, 1.6, 4.4, 7.4, 9.6):
        B.gap(B.u - x, 0.008, 0.45, 0.001)
    for v in (1.35, 2.75, 4.1):
        B.gap(np.hypot(B.v - v, 9 * ((B.u > 10.6) | (B.u < -7))), 0.008, 0.4, 0.0008)
    gear = s.SHAPE["doors"]["mainGear"]
    B.gap(B.box(s.NOSE - gear["sTo"], gear["zFrom"], s.NOSE - gear["sFrom"], gear["zTo"], 0.12), 0.014, 0.6, 0.0018)
    B.gap(np.hypot(B.v - 1.45, 9 * ((B.u > s.NOSE - gear["sFrom"]) | (B.u < s.NOSE - gear["sTo"]))), 0.012, 0.55, 0.0015)
    # Inlets and outlets of the air conditioning, as dark slots with a soft floor.
    for u0, v0, u1, v1, r_ in ((8.1, 0.75, 9.1, 1.2, 0.18), (5.2, 0.8, 5.8, 1.15, 0.05)):
        d = B.box(u0, v0, u1, v1, r_)
        depth = s.smoother(-d / 0.2)
        B.base *= 1 - 0.86 * s.smoother(-d / 0.03) * (0.6 + 0.4 * depth)
        B.gap(d, 0.02, 0.5, 0.004)
    slit = (B.box(5.2, 0.8, 5.8, 1.15) < 0) & (np.abs((B.u / 0.075) % 1 - 0.5) < 0.22)
    B.base[slit] = 0.55
    grime(B, 0.03, below=2.0)
    S.put(B, 1544, 0)

    Y = s.Patch(232, 1016, 10.8, 1.7, seed=51)
    Y.rough[:] = 0.36
    for x in (2.4, 5.1, 7.9):
        Y.gap(Y.u - x, 0.008, 0.45, 0.001)
    Y.gap(Y.box(5.6, 0.6, 6.6, 1.05, 0.06), 0.007, 0.4, 0.0008)
    Y.gap(Y.box(3.1, 0.7, 3.7, 1.0, 0.05), 0.007, 0.4, 0.0008)
    bare = (Y.v < 0.5) & (Y.u > 4.2) & (Y.u < 8.6)
    edge = np.hypot(np.maximum(np.maximum(4.2 - Y.u, Y.u - 8.6), 0), Y.v - 0.5) * (Y.v > 0.4) + 9 * (Y.v <= 0.4)
    Y.metal[bare] = 1
    Y.rough[bare] = 0.36
    Y.tint[bare] = np.array([0.80, 0.755, 0.70])
    Y.base[bare] *= 1 - 0.16 * np.clip(Y.noise(0.5, 0.2), 0, 1.5)[bare]
    Y.gap(edge, 0.008, 0.5, 0.001)
    grime(Y, 0.025)
    S.put(Y, 1808, 0)
    N = s.Patch(232, 232, 3.0, 3.0, seed=52)
    N.rough[:] = 0.36
    S.put(N, 1808, 1032)
    return S


# ── Assembly ───────────────────────────────────────────────────────────────────
def everything(level):
    """All objects of one level, in the axes of the aircraft."""
    suffix = ("", "-mid", "-low")[level]
    fixed = s.Mesh("aircraft-fuselage" + suffix)
    crown, sides, insides = s.Mesh("shell-crown" + suffix), {}, []
    for starboard in (True, False):
        f, c, w = skin_half(level, starboard)
        side_parts(f, level, starboard)
        name = "shell-starboard" if starboard else "shell-port"
        if level == 0:
            low, high = (float(s.angle_at(FORE, s.CUT[k])) for k in ("low", "high"))
            behind = s.Mesh("inside")
            structure(behind, low, high, window=True)
            insides.append(behind if starboard else behind.mirrored("inside"))
            insides[-1].name = name.replace("shell", "inside")
        if not starboard:
            f, c, w = (q.mirrored(q.name) for q in (f, c, w))
        w.name = name + suffix
        fixed.take(f)
        crown.take(c)
        sides[name] = w
    if level == 0:
        high = float(s.angle_at(FORE, s.CUT["high"]))
        insides.append(s.Mesh("inside-crown"))
        structure(insides[-1], high, np.pi - high)
    half = s.Mesh("half")
    fairing(half, level)
    fixed.take(half).take(half.mirrored("half"))
    small_parts(fixed, level)
    tail_cone(fixed, level)

    tail = s.Mesh("aircraft-tail" + suffix)
    one = s.Mesh("half")
    tailplane(one, level)
    tail.take(one).take(one.mirrored("half"))
    fin(tail, level)
    if level == 0:
        tail_parts(tail)

    wings, right = s.Mesh("aircraft-wings" + suffix), s.Mesh("half")
    wing(right, level)
    flap_fairings(right, level)
    wing_parts(right, level)
    left = right.mirrored("half")
    # Red to port.
    green, red = part("green")[1], part("red")[1]
    left.parts = [(v, n, np.where(np.isclose(uv, green), red, uv), c, fl, f, m) for v, n, uv, c, fl, f, m in left.parts]
    wings.take(right).take(left)

    engines, one = s.Mesh("aircraft-engines" + suffix), s.Mesh("half")
    nacelle(one, level)
    core(one, level)
    pylon(one, level)
    m, lip = s.engine_frame(1)
    one = one.moved(m, lip)
    engines.take(one).take(one.mirrored("half"))
    return [fixed, crown, sides["shell-starboard"], sides["shell-port"], *insides, tail, wings, engines]


def settle(v, n, faces, mat, mats, light):
    """Makes the baked shade of large surfaces smooth.

    Their vertices lie far apart. One that is buried in another part would draw a dark wedge into
    the open surface, so it takes over the light of its visible neighbours, and all are averaged
    over the distance between them."""
    from scipy.spatial import cKDTree

    large = [k for k, m in enumerate(mats) if m in ("aircraft-skin", "aircraft-wing")]
    used = np.unique(faces[np.isin(mat, large)])
    if len(used) < 40:
        return light
    p, d, l = v[used], n[used], light[used]
    seen = l > 0.34
    for reach, count, sources in ((0.5, 12, seen), (0.28, 24, np.ones(len(used), bool))):
        tree = cKDTree(p[sources])
        far_, near = tree.query(p, min(count, int(sources.sum())))
        w = np.exp(-((far_ / reach) ** 2) * 2) * (np.einsum("ik,ijk->ij", d, d[sources][near]) > 0.6) + 1e-9
        mean = (w * l[sources][near]).sum(1) / w.sum(1)
        l = np.where(seen, l, mean) if count == 12 else mean
    out = light.copy()
    out[used] = l
    return out


def place_of(name):
    """Where objects stand that are modelled around their own origin."""
    d = json.loads(LAYOUT.read_text())
    if name.startswith("radome"):
        return [np.vstack([np.eye(3), d["radome"]["at"]])]
    if name.startswith("fan"):
        out = []
        for side in (-1, 1):
            m, _ = s.engine_frame(side)
            out.append(np.vstack([m, s.engine_point(s.FAN_A, 0, 0, side)]))
        return out
    return [np.vstack([np.eye(3), np.zeros(3)])]


def main():
    import bpy

    import forge as f
    import travel as t

    draft = "--draft" in sys.argv
    layout()
    f.reset()
    sheets = {}
    for name, make in (("skin", skin_sheet), ("wing", wing_sheet)):
        kinds = ("base", "normal", "orm")
        files = [f.WORK / f"aircraft-{name}-{k}.png" for k in kinds]
        if "--keep-maps" in sys.argv and all(q.exists() for q in files):
            pictures = [bpy.data.images.load(str(q)) for q in files]
        else:
            pictures = [f.image(q.stem, a) for q, a in zip(files, make().images())]
        sheets[f"aircraft-{name}"] = f.material(f"aircraft-{name}", **dict(zip(kinds, pictures)))
    palette = f.Palette("aircraft-parts", PARTS)
    sheets["aircraft-parts"] = palette.material
    glass = f.material("aircraft-glass", color=(0.012, 0.015, 0.019), rough=0.05)
    next(n for n in glass.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Alpha"].default_value = 0.62
    glass.surface_render_method = "BLENDED"
    sheets["aircraft-glass"] = glass
    for m in sheets.values():
        m.use_backface_culling = True

    def build(M, suffix=""):
        v, n, uv, paint, flex, faces, mat, mats = M.arrays()
        place = lambda q: np.column_stack([q[:, 0], -q[:, 2], q[:, 1]])  # noqa: E731
        me = bpy.data.meshes.new(M.name)
        me.from_pydata(place(v).tolist(), [], faces.tolist())
        loops = np.empty(len(me.loops), int)
        me.loops.foreach_get("vertex_index", loops)
        me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.clip(uv[loops], 0, 1).ravel())
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.normals_split_custom_set_from_vertices(place(n).tolist())
        for key in mats:
            me.materials.append(sheets[key])
        me.polygons.foreach_set("material_index", mat)
        ob = bpy.data.objects.new(M.name + suffix, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob, paint, flex, (v, n, faces, mat, mats)

    def seat(ob, rows):
        from mathutils import Matrix

        m = np.eye(4)
        m[:3, :3], m[:3, 3] = rows[:3], rows[3]
        swap = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]])
        ob.matrix_world = Matrix((swap @ m @ swap.T).tolist())

    out, table = [], {}
    for level in range(3):
        suffix = ("", "-mid", "-low")[level]
        meshes = everything(level)
        fans = fan(level)
        fans.name += suffix
        meshes.append(fans)
        if level == 0:
            meshes += [radome(), radome_plate(), ground_antennas(), blinds(1), blinds(-1), opening(), opening_deck(), passage_covers()]
        else:
            meshes.append(radome(level))
        built = [(M, *build(M)) for M in meshes]
        # Where things stand while the shade is measured.
        stand_ins = []
        for M, ob, *_ in built:
            rows = place_of(M.name)
            seat(ob, rows[0])
            for more in rows[1:]:
                copy = bpy.data.objects.new("copy", ob.data)
                bpy.context.scene.collection.objects.link(copy)
                seat(copy, more)
                stand_ins.append(copy)
        for o in bpy.context.scene.objects:
            o.hide_render = not (o in stand_ins or any(o is b[1] for b in built))
        for M, ob, paint, flex, (v, n_, faces, mat, mats) in built:
            # The inside of the shell is measured with the shell open, the rest with it closed.
            inside = M.name.startswith(("opening", "inside", "antenna-ground", "radome-plate"))
            for N, other, *_ in built:
                # The radome comes off: it leaves no shade on the skin.
                away = ("shell", "blind", "radome") if inside else ("opening", "inside", "radome")
                other.hide_render = N is not M and (N.name.startswith(away) or N.name == "passage-covers")
            if draft or M.name in ("radome", "radome-mid", "radome-low"):
                # The cover is as light as the detailed one, which has no baked shade.
                light = np.ones(len(v))
            else:
                t.shade([ob], 1.6, 1.0, 64 if level == 0 else 32)
                layer = ob.data.color_attributes["shade"]
                c = np.empty(len(layer.data) * 4, np.float32)
                layer.data.foreach_get("color", c)
                loops = np.empty(len(ob.data.loops), int)
                ob.data.loops.foreach_get("vertex_index", loops)
                c = c.reshape(-1, 4)[:, 0]
                light = np.bincount(loops, c, len(v)) / np.maximum(np.bincount(loops, minlength=len(v)), 1)
                ob.data.color_attributes.remove(layer)
                light = 1 - 0.78 * (1 - settle(v, n_, faces, mat, mats, light))
            linear = lambda q: np.where(q <= 0.04045, q / 12.92, ((q + 0.055) / 1.055) ** 2.4)  # noqa: E731
            # Few steps on small parts, where nobody sees them, keep the file small.
            small = np.zeros(len(v), bool)
            small[faces[mat == mats.index("aircraft-parts")] if "aircraft-parts" in mats else []] = True
            step = np.where(small, 12, 32)
            colour = linear(paint / 255) * (np.round(light * step) / step)[:, None]
            layer = ob.data.color_attributes.new("shade", "BYTE_COLOR", "POINT")
            layer.data.foreach_set("color", np.column_stack([colour, np.ones(len(v))]).astype(np.float32).ravel())
            ob.data.color_attributes.active_color = layer
            # The export takes the layer that is set for rendering, which the bake has moved.
            ob.data.color_attributes.render_color_index = ob.data.color_attributes.find("shade")
            if flex.any():
                a = ob.data.attributes.new("_FLEX", "FLOAT", "POINT")
                a.data.foreach_set("value", flex.astype(np.float32))
            table[M.name] = len(ob.data.polygons)
        for o in stand_ins:
            bpy.data.objects.remove(o)
        out += [b[1] for b in built]
    M = far()
    ob, paint, flex, (v, *_) = build(M)
    layer = ob.data.color_attributes.new("shade", "BYTE_COLOR", "POINT")
    layer.data.foreach_set("color", np.ones(len(v) * 4, np.float32))
    ob.data.color_attributes.active_color = layer
    ob.data.attributes.new("_FLEX", "FLOAT", "POINT").data.foreach_set("value", flex.astype(np.float32))
    table[M.name] = len(ob.data.polygons)
    out.append(ob)
    from mathutils import Matrix

    for ob in bpy.context.scene.objects:
        ob.hide_render = False
        ob.matrix_world = Matrix.Identity(4)
        ob.select_set(ob in out)
    path = f.WORK / "aircraft.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", use_selection=True, export_apply=False, export_yup=True,
        export_image_format="AUTO", export_tangents=False, export_animations=False, export_extras=False,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=False,
        export_attributes=True,
    )
    for k, v in table.items():
        print(f"{k:28} {v:7d}")
    for level, suffix in enumerate(("", "-mid", "-low")):
        own = sum(v for k, v in table.items() if (k.endswith(("-mid", "-low")) and k.endswith(suffix) if suffix else not k.endswith(("-mid", "-low", "-far"))))
        fans = table["fan" + suffix]
        print(f"level {level}: {own + fans} triangles with both fans")
    print(f"{path} {path.stat().st_size / 1e6:.2f} MB")


if __name__ == "__main__":
    layout() if "--layout" in sys.argv else main()
