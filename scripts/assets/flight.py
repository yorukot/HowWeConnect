"""Shape of the aircraft of "Beyond the reach of cables", as plain functions.

Axes of the aircraft: x forward, y up, z to starboard, metres, origin on the axis of the
fuselage halfway along its length. The type is invented. Its proportions are the averages of
existing twin-engine wide-bodies in data/raw/remote/shapes.json, which names the planning
manuals and the NASA Common Research Model as sources. Where that table has steps from
reading a drawing, the curves here are smoothed by at most a few centimetres.

Needs numpy and scipy only, so that other scripts can ask where the skin is:
`outline(x)`, `skin(x, angle)`, `wing(z)`. build_aircraft.py makes the model from it.
"""

import json
import pathlib

import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator, make_smoothing_spline

ROOT = pathlib.Path(__file__).resolve().parents[2]
SHAPE = json.loads((ROOT / "data/raw/remote/shapes.json").read_text())["aircraft"]


def table(block, rows="stations"):
    """A table of shapes.json as columns by name."""
    return dict(zip(block["columns"], np.array(block[rows], float).T))


def smoother(t):
    t = np.clip(t, 0, 1)
    return t * t * t * (t * (t * 6 - 15) + 10)


# ── Fuselage ───────────────────────────────────────────────────────────────────
NOSE, TAIL = SHAPE["fuselage"]["length"] / 2, -SHAPE["fuselage"]["length"] / 2
_body = table(SHAPE["fuselage"])
# In plan view the root of the tailplane hides the side of the tail cone. Our own values there.
_keep = (_body["s"] < 55.5) | (_body["s"] > 63)
_body = {k: v[_keep] for k, v in _body.items()}
_seen = {"s": (56.5, 58.0, 59.5, 61.0, 62.3), "halfWidth": (1.67, 1.36, 1.06, 0.765, 0.52)}
_full = table(SHAPE["fuselage"])
for _s, _h in zip(*_seen.values()):
    _at = np.searchsorted(_body["s"], _s)
    _row = {k: np.interp(_s, _full["s"], _full[k]) for k in _body} | {"halfWidth": _h}
    _body = {k: np.insert(v, _at, _row[k]) for k, v in _body.items()}
_FLAT = (12.0, 43.0)  # distance behind the nose between which the section is constant


def _curve(column):
    """Nose as a smooth curve over the root of the distance, barrel constant, tail smooth again."""
    s, v = _body["s"], _body[column]
    flat = v[np.argmin(np.abs(s - 20))]
    front, back = s <= _FLAT[0] + 3, s >= _FLAT[1] - 3
    t = np.sqrt(s[front])
    w = np.where(t == 0, 1e4, 1.0 + 4 * (s[front] > _FLAT[0] - 1))
    nose = make_smoothing_spline(t, v[front], w=w, lam=2e-5)
    tail = make_smoothing_spline(s[back], v[back], w=1.0 + 30 * (s[back] < _FLAT[1]), lam=4e-2)

    def at(d):
        a, b = smoother((d - (_FLAT[0] - 2)) / 3), smoother((d - (_FLAT[1] - 1)) / 4)
        n = nose(np.sqrt(np.clip(d, 0, _FLAT[0] + 3)))
        q = tail(np.clip(d, _FLAT[1] - 3, s[-1]))
        return np.where(d < 25, n * (1 - a) + flat * a, flat * (1 - b) + q * b)

    return at


_crown, _keel, _half, _mid = (_curve(k) for k in ("yCrown", "yKeel", "halfWidth", "yMid"))


def outline(x):
    """Crown, keel, half width and height of the widest point at station x."""
    d = NOSE - np.asarray(x, float)
    return _crown(d), _keel(d), np.maximum(_half(d), 0), _mid(d)


def skin(x, angle, out=0.0):
    """Point of the outer skin, moved outwards by `out`. Angle: 0 starboard, π/2 crown, −π/2 keel."""
    top, low, half, mid = outline(x)
    c, s = np.cos(angle), np.sin(angle)
    up = np.where(s >= 0, top - mid, mid - low)
    return np.stack(np.broadcast_arrays(x, mid + (up + out) * s, (half + out) * c), -1)


def side_at(x, y, out=0.0):
    """Half width of the skin at height y."""
    top, low, half, mid = outline(x)
    up = np.where(np.asarray(y) >= mid, top - mid, mid - low) + out
    return (half + out) * np.sqrt(np.clip(1 - ((y - mid) / up) ** 2, 0, None))


def angle_at(x, y):
    """Angle on the starboard side at which the skin has height y."""
    top, low, half, mid = outline(x)
    up = np.where(np.asarray(y) >= mid, top - mid, mid - low)
    return np.arcsin(np.clip((y - mid) / up, -1, 1))


# ── Frames, windows, doors ─────────────────────────────────────────────────────
PITCH = SHAPE["cabinWindows"]["pitch"]
_first = NOSE - SHAPE["cabinWindows"]["s"][0]
FRAME0 = _first + PITCH / 2  # one of the frames; the others follow at whole multiples of the pitch
FLOOR = SHAPE["doors"]["sill"]
CEILING = 2.0
WINDOW = {"width": 0.28, "height": 0.47, "corner": 0.13, "y": SHAPE["cabinWindows"]["yCentre"]}
DOOR = {"width": 1.07, "height": 1.9, "corner": 0.12}
DOORS = [(d["name"], d["x"]) for d in SHAPE["doors"]["passenger"]]
OPENING = tuple(round(FRAME0 - k * PITCH, 3) for k in (70, 50))
CUT = {"high": 1.46, "low": -0.26}


def windows():
    """Stations of the cabin windows, the same on both sides, from front to rear."""
    x = {round(NOSE - s, 3) for s in SHAPE["cabinWindows"]["s"]}
    # The stretch that opens has a window in every bay.
    x |= {round(OPENING[1] - (k + 0.5) * PITCH, 3) for k in range(20)}
    return sorted(x, reverse=True)


# ── Wing ───────────────────────────────────────────────────────────────────────
_w = table(SHAPE["wing"])
TIP = float(_w["z"][-1])
SIDE = SHAPE["wing"]["sideOfBody"]["z"]
_wing = {k: PchipInterpolator(_w["z"], _w[k]) for k in ("chord", "tc", "xQuarter")}
_wing["twistDeg"] = make_smoothing_spline(_w["z"], _w["twistDeg"], lam=1.0)
_wing["y"] = make_smoothing_spline(_w["z"], _w["yQuarter"] + _w["flexCruise"], w=1.0 + 5.0 * (_w["z"] > 27), lam=0.05)


def wing(z):
    """Quarter point (x, y), chord, twist in degrees (nose up) and thickness to chord at z ≥ 0, in cruise."""
    z = np.asarray(z, float)
    return tuple(_wing[k](z) for k in ("xQuarter", "y", "chord", "twistDeg", "tc"))


_air = np.array(SHAPE["wing"]["airfoil"]["points"], float)
_air_t = SHAPE["wing"]["airfoil"]["maxThickness"]
# One smooth curve around the whole section: the root of the chord share, negative below.
_round = CubicSpline(
    np.concatenate([-np.sqrt(_air[:0:-1, 0]), np.sqrt(_air[:, 0])]), np.concatenate([_air[:0:-1, 2], _air[:, 1]])
)


def section(c):
    """Supercritical section at contour parameter c: −1 trailing edge below, 0 nose, 1 trailing
    edge above. Share of the chord, camber and signed half thickness (for a thickness of one)."""
    up, low = _round(np.abs(c)), _round(-np.abs(c))
    return c * c, (up + low) / 2, np.sign(c) * (up - low) / 2 / _air_t


def tail_section(c):
    """The same for the symmetrical section of the tail surfaces, NACA four-digit form."""
    r = np.abs(c)
    x = r * r
    return x, 0 * x, np.sign(c) * 5 * (0.2969 * r - 0.1260 * x - 0.3516 * x**2 + 0.2843 * x**3 - 0.1036 * x**4)


def wing_point(c, z):
    """Point of the wing surface in cruise at contour parameter c and span station z ≥ 0."""
    x, y, chord, twist, thick = wing(z)
    xc, camber, half = section(c)
    inboard = 1 - 0.4 * np.clip((8 - z) / (8 - SIDE), 0, 1)
    # The trailing edge is as thick as a finger, and the tip is closed in a half round.
    closing = np.sqrt(np.clip(1 - np.clip((z - (TIP - 0.09)) / 0.09, 0, 1) ** 2, 0, 1))
    h = (camber * inboard + half * thick * closing) * chord + np.sign(c) * 0.006 * xc * closing
    a = np.radians(twist)
    dx = (0.25 - xc) * chord
    return np.stack(
        np.broadcast_arrays(x + dx * np.cos(a) - h * np.sin(a), y + dx * np.sin(a) + h * np.cos(a), z), -1
    )


def flex(z):
    """Share of a movement of the wing tip that reaches span station z, 0 at the body, 1 at the tip."""
    return np.clip((np.abs(np.asarray(z, float)) - SIDE) / (TIP - SIDE), 0, 1) ** 2


# ── Engine ─────────────────────────────────────────────────────────────────────
_e = SHAPE["engine"]
_pos = _e["position"]
LIP = np.array([_pos["xLip"], _pos["yAxis"], _pos["z"]])
PITCH_UP, TOE_IN = np.radians(_pos["pitchDeg"]), np.radians(_pos["toeInDeg"])
FAN_A = 1.55  # plane of the fan, metres behind the lip
FAN_RADIUS = _e["fan"]["tipRadius"]


def engine_frame(side=1):
    """Rotation and lip position of an engine. Columns: along the axis forward, up, starboard."""
    p, t = PITCH_UP, TOE_IN * side
    up = np.array([[np.cos(p), -np.sin(p), 0], [np.sin(p), np.cos(p), 0], [0, 0, 1]])
    turn = np.array([[np.cos(t), 0, np.sin(t)], [0, 1, 0], [-np.sin(t), 0, np.cos(t)]])
    lip = LIP * [1, 1, side]
    # The nacelle hangs on the wing and moves up with its bend in cruise.
    lip[1] += float(np.interp(LIP[2], _w["z"], _w["flexCruise"]))
    return turn @ up, lip


def engine_point(a, h, b, side=1):
    """From engine coordinates (a behind the lip, h up, b to starboard) to the aircraft."""
    m, lip = engine_frame(side)
    return lip + np.stack(np.broadcast_arrays(-np.asarray(a, float), h, b), -1) @ m.T


# ── Mesh ───────────────────────────────────────────────────────────────────────
class Mesh:
    """Triangles with everything the viewer needs per vertex, collected patch by patch.

    Coordinates are those of the aircraft. `paint` is the sRGB colour (0 to 255) that the
    maps of the material multiply; `flex` says how far a vertex follows the bend of the wing.
    """

    def __init__(self, name):
        self.name = name
        self.parts = []
        self.count = 0

    def add(self, v, n, uv, faces, material, paint=(255, 255, 255), flex=0.0):
        v = np.asarray(v, float).reshape(-1, 3)
        m = len(v)
        n = np.asarray(n, float)
        n = n.reshape(-1, 3) if n.ndim == 3 else np.broadcast_to(n, (m, 3))
        uv = np.broadcast_to(np.asarray(uv, float), (m, 2))
        paint = np.broadcast_to(np.asarray(paint, float), (m, 3))
        flex = np.broadcast_to(np.asarray(flex, float), (m,))
        faces = np.asarray(faces, int).reshape(-1, 3)
        # Faces without an area, as at the tip of a cone, only cost time.
        a, b, c = (v[faces[:, k]] for k in range(3))
        faces = faces[np.linalg.norm(np.cross(b - a, c - a), axis=1) > 1e-9]
        self.parts.append((v, n, uv, paint, flex, faces + self.count, material))
        self.count += m

    @property
    def triangles(self):
        return sum(len(p[5]) for p in self.parts)

    def arrays(self):
        v, n, uv, paint, flex, faces = (np.concatenate([p[k] for p in self.parts]) for k in range(6))
        mats = sorted({p[6] for p in self.parts})
        mat = np.concatenate([np.full(len(p[5]), mats.index(p[6])) for p in self.parts])
        # Keep only what a face uses.
        used = np.unique(faces)
        index = np.full(len(v), -1)
        index[used] = np.arange(len(used))
        length = np.linalg.norm(n[used], axis=1, keepdims=True)
        return v[used], n[used] / np.maximum(length, 1e-9), uv[used], paint[used], flex[used], index[faces], mat, mats

    def mirrored(self, name, keep=None):
        """The same on the other side of the plane of symmetry."""
        out = Mesh(name)
        for v, n, uv, paint, flex, faces, material in self.parts:
            out.parts.append((v * [1, 1, -1], n * [1, 1, -1], uv, paint, flex, faces[:, ::-1], material))
        out.count = self.count
        return out

    def take(self, other):
        for v, n, uv, paint, flex, faces, material in other.parts:
            self.parts.append((v, n, uv, paint, flex, faces + self.count, material))
        self.count += other.count
        return self

    def moved(self, m, at, flex=None):
        """A copy, turned by the matrix and set down at a place."""
        out = Mesh(self.name)
        for v, n, uv, paint, old, faces, material in self.parts:
            new = old if flex is None else np.full(len(v), flex)
            out.parts.append((v @ m.T + at, n @ m.T, uv, paint, new, faces, material))
        out.count = self.count
        return out


def quads(rows, cols, wrap=False, skip=None):
    """Triangles of a grid of rows × cols vertices, counter-clockwise for row up and column right."""
    i, j = np.meshgrid(np.arange(rows - 1), np.arange(cols if wrap else cols - 1), indexing="ij")
    a, b = i * cols + j, i * cols + (j + 1) % cols
    c, d = b + cols, a + cols
    if skip is not None:
        keep = ~skip[: rows - 1, : a.shape[1]]
        a, b, c, d = a[keep], b[keep], c[keep], d[keep]
    return np.concatenate([np.stack([a, b, c], -1).reshape(-1, 3), np.stack([a, c, d], -1).reshape(-1, 3)])


def surface(fn, us, vs, eps=1e-4):
    """Points and exact normals of fn(u, v) on a grid. Normal = d/dv × d/du."""
    u, v = np.meshgrid(us, vs, indexing="ij")
    p = fn(u, v)
    eu = eps * max(1e-9, np.ptp(us) or 1)
    ev = eps * max(1e-9, np.ptp(vs) or 1)
    lo_u, hi_u = np.clip(u - eu, min(us), max(us)), np.clip(u + eu, min(us), max(us))
    lo_v, hi_v = np.clip(v - ev, min(vs), max(vs)), np.clip(v + ev, min(vs), max(vs))
    du, dv = fn(hi_u, v) - fn(lo_u, v), fn(u, hi_v) - fn(u, lo_v)
    n = np.cross(dv, du) * np.sign(us[-1] - us[0]) * np.sign(vs[-1] - vs[0])
    size = np.linalg.norm(n, axis=-1, keepdims=True)
    return p, n / np.maximum(size, 1e-15), size[..., 0]


# ── Paint: maps in physical units ──────────────────────────────────────────────
class Sheet:
    """One set of maps: colour that multiplies the paint, normal, and roughness with metalness."""

    def __init__(self, size=2048):
        self.size = size
        self.base = np.ones((size, size, 3), np.float32)
        self.slope = np.zeros((size, size, 2), np.float32)
        self.rough = np.full((size, size), 0.4, np.float32)
        self.metal = np.zeros((size, size), np.float32)

    def put(self, patch, row, col):
        """Places a patch; its slopes come from its height field in metres."""
        rows, cols = patch.h.shape
        at = np.s_[row : row + rows, col : col + cols]
        wrap = patch.wrap
        h = np.pad(patch.h, ((1, 1), (1, 1)), mode="edge")
        if wrap:
            h[:, 0], h[:, -1] = h[:, -2], h[:, 1]
        du = (h[1:-1, 2:] - h[1:-1, :-2]) / 2 / patch.du
        dv = (h[:-2, 1:-1] - h[2:, 1:-1]) / 2 / patch.dv
        self.slope[at] = np.dstack([du, dv])
        self.base[at] = np.clip(patch.base[..., None] * patch.tint, 0, 1)
        self.rough[at] = np.clip(patch.rough, 0.05, 1)
        self.metal[at] = np.clip(patch.metal, 0, 1)

    def images(self):
        # Scattered rounding: shades that differ by less than a step must not show as contour lines.
        random = np.random.default_rng(3)
        to8 = lambda a: np.uint8(np.clip(np.floor(a * 255 + random.random(a.shape[:2])[..., None]), 0, 255))  # noqa: E731
        n = np.dstack([-self.slope[..., 0], -self.slope[..., 1], np.ones((self.size, self.size))])
        n /= np.linalg.norm(n, axis=2, keepdims=True)
        orm = np.dstack([np.ones_like(self.rough), self.rough, self.metal])
        return to8(self.base), np.uint8(np.round(n * 127.5 + 127.5)), to8(orm)


class Patch:
    """A part of a sheet. `u` runs to the right and `v` upwards, both in metres on the real thing."""

    def __init__(self, rows, cols, width, height, u0=0.0, v0=0.0, wrap=False, seed=1):
        self.wrap = wrap
        self.du = width / cols  # may be replaced by an array where the part tapers
        self.dv = height / rows
        self.u = np.broadcast_to(u0 + (np.arange(cols) + 0.5) * width / cols, (rows, cols)).copy()
        self.v = np.broadcast_to(v0 + (rows - np.arange(rows) - 0.5)[:, None] * height / rows, (rows, cols)).copy()
        self.h = np.zeros((rows, cols), np.float32)
        self.base = np.ones((rows, cols), np.float32)
        self.tint = np.ones((rows, cols, 3), np.float32)
        self.rough = np.full((rows, cols), 0.3, np.float32)
        self.metal = np.zeros((rows, cols), np.float32)
        self.random = np.random.default_rng(seed)

    def noise(self, scale_u, scale_v):
        """Smooth noise of mean 0 and spread 1 with features of these sizes in metres."""
        from scipy.ndimage import gaussian_filter

        n = self.random.standard_normal(self.h.shape)
        du, dv = np.mean(self.du), np.mean(self.dv)
        n = gaussian_filter(n, (scale_v / dv, scale_u / du), mode=("nearest", "wrap" if self.wrap else "nearest"))
        return (n / n.std()).astype(np.float32)

    def gap(self, distance, width=0.008, dark=0.45, depth=0.0012):
        """A joint: dark in the middle, with soft edges. At least about a pixel wide."""
        w = np.maximum(width, np.maximum(self.du, self.dv) * 0.9) / 2
        share = np.minimum(1.0, width / (2 * w)) ** 0.5
        p = np.exp(-((np.abs(distance) / w) ** 2))
        self.base *= 1 - dark * share * p
        self.h -= depth * share * p
        self.rough += 0.25 * share * p

    def box(self, u0, v0, u1, v1, radius=0.0):
        """Signed distance to an upright rectangle with round corners, negative inside."""
        x = np.abs(self.u - (u0 + u1) / 2) - (u1 - u0) / 2 + radius
        y = np.abs(self.v - (v0 + v1) / 2) - (v1 - v0) / 2 + radius
        return np.hypot(np.maximum(x, 0), np.maximum(y, 0)) + np.minimum(np.maximum(x, y), 0) - radius

    def rivets(self, along, across, pitch=0.03, size=0.004, strength=0.1):
        """A row of fasteners: `along` runs with the row, `across` is the distance from it."""
        wave = 0.5 + 0.5 * np.cos(2 * np.pi * along / pitch)
        p = wave**2 * np.exp(-((across / size) ** 2))
        self.base *= 1 - strength * p
        self.h -= 0.00025 * p
