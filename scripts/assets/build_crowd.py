"""Models the figures that stand for a hundred people.

Three adults in everyday clothes, standing at rest, in the manner of the figures in an
architectural model: true proportions, no faces, no gestures. Each body is a set of
smooth distance fields, one per garment; what lies hidden under another garment is cut
away, so no triangle is spent on it. Colours are not part of the model: the texture
coordinate says which garment a vertex belongs to (u) and how much light reaches it (v),
and the actor chooses the colours.

Writes .work/assets/crowd.glb: three levels of every figure and a closed body that stands
in for it in the shadow map.
Run:  .venv/bin/python scripts/assets/build_crowd.py
"""

import sys

import bpy  # noqa: F401  (provides mathutils)
import numpy as np
from mathutils import Matrix
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import forge as f  # noqa: E402

GARMENTS = ("top", "legs", "skin", "hair", "shoe")
HEIGHT = 1.72
STEP = 0.0095
GRID = [np.arange(-0.36, 0.36, STEP), np.arange(-0.27, 0.27, STEP), np.arange(-0.03, 1.80, STEP)]
P = np.stack(np.meshgrid(*GRID, indexing="ij"), -1)
Z = P[..., 2]
# Triangles for each level, shared out among the garments by their visible area.
LEVELS = {"high": 1500, "medium": 560, "low": 430}


def cone(a, b, ra, rb, squash=(1, 1)):
    """Tapered limb with round ends and an oval section."""
    a, b = np.array(a, float), np.array(b, float)
    s = np.array([squash[0], squash[1], 1.0])
    ab, pa = (b - a) / s, (P - a) / s
    t = np.clip((pa @ ab) / (ab @ ab), 0, 1)
    return (np.linalg.norm(pa - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)) * min(s)


def ball(c, r):
    r = np.array(r, float)
    return (np.linalg.norm((P - np.array(c, float)) / r, axis=-1) - 1) * r.min()


def blend(ds, k):
    out = ds[0]
    for d in ds[1:]:
        t = np.clip(0.5 + 0.5 * (d - out) / k, 0, 1)
        out = d * (1 - t) + out * t - k * t * (1 - t)
    return out


def figure(shoulder, chest, waist, hip, hem, skirt, stance, hair, sleeve):
    """
    shoulder  half the distance between the shoulder joints
    chest, waist, hip  half widths of the body
    hem       height at which the top garment ends
    skirt     half width of the top garment at its hem
    stance    (which leg carries the weight, how far the other foot stands out)
    hair      'short', 'long' or 'tied'
    sleeve    radius of the upper arm in its sleeve
    """
    lean, out = stance
    legs, shoes = [], []
    for s in (-1, 1):
        free = s != lean
        foot = (s * (0.092 + (out if free else 0)), -0.030 if free else 0.012)
        hip_at = (s * hip * 0.54, 0.0, 0.90)
        knee = (s * (hip * 0.56 + (out * 0.55 if free else 0)), -0.032 if free else 0.0, 0.485)
        ankle = (foot[0], foot[1] + 0.02, 0.085)
        legs += [cone(hip_at, knee, hip * 0.545, 0.060, (1, 1.06)), cone(knee, ankle, 0.060, 0.048, (1, 1.14))]
        turn = s * (0.26 if free else 0.12)
        dx, dy = np.sin(turn), -np.cos(turn)
        x, y = foot
        shoes.append(blend([
            cone((x, y + 0.036, 0.038), (x + dx * 0.145, y + dy * 0.145, 0.029), 0.042, 0.035),
            cone((x, y + 0.02, 0.05), (x, y + 0.02, 0.095), 0.045, 0.041),
        ], 0.02))
    trousers = blend([*legs, ball((0, 0.004, 0.93), (hip, 0.118, 0.11))], 0.035)
    shoes = np.maximum(np.minimum(*shoes), -Z)

    body = [
        cone((0, 0.0, 0.94), (0, 0.004, 1.13), hip * 0.97, waist, (1.0, 0.70)),
        cone((0, 0.004, 1.13), (0, 0.008, 1.33), waist, chest, (1.0, 0.66)),
        cone((-shoulder * 0.8, 0.012, 1.402), (shoulder * 0.8, 0.012, 1.402), 0.060, 0.060),
        cone((0, 0.016, 1.40), (0, 0.012, 1.472), 0.086, 0.058, (1, 0.9)),
    ]
    arms, hands = [], []
    for s in (-1, 1):
        near = s == lean
        a, b = (s * shoulder, 0.012, 1.383), (s * (shoulder + 0.046), 0.034 if near else 0.028, 1.10)
        c = (s * (shoulder + 0.036), -0.022 if near else -0.034, 0.866)
        arms.append(blend([cone(a, b, sleeve, sleeve * 0.82), cone(b, c, sleeve * 0.82, sleeve * 0.66)], 0.02))
        w = np.array(c) + [0, -0.002, -0.008]
        hands.append(blend([
            cone(w, w + [-s * 0.005, -0.014, -0.082], 0.027, 0.018, (0.68, 1)),
            cone(w + [-s * 0.008, -0.018, -0.028], w + [-s * 0.016, -0.034, -0.070], 0.012, 0.009),
        ], 0.015))
    top = blend([blend(body, 0.06), *arms], 0.028)
    drop = cone((0, 0.002, hem + 0.02), (0, 0.002, 0.99), skirt, hip * 0.96, (1.0, 0.74))
    top = np.maximum(blend([top, drop], 0.035), hem - Z)

    head = blend([
        ball((0, -0.004, 1.640), (0.075, 0.092, 0.103)),
        ball((0, -0.030, 1.586), (0.055, 0.060, 0.058)),
        cone((0, 0.012, 1.43), (0, 0.004, 1.56), 0.053, 0.048),
    ], 0.03)
    head = blend([head, ball((0, -0.097, 1.622), (0.011, 0.016, 0.021))], 0.02)
    front = ball((0, -0.088, 1.600), (0.084, 0.076, 0.094))
    crown = np.maximum(ball((0, 0.008, 1.656), (0.084, 0.100, 0.098)), -front)
    if hair == "long":
        fall = cone((0, 0.040, 1.630), (0, 0.052, 1.455), 0.086, 0.074, (1, 0.62))
        crown = np.maximum(blend([crown, fall], 0.03), -front)
    if hair == "tied":
        crown = blend([crown, ball((0, 0.118, 1.665), (0.036, 0.034, 0.036))], 0.02)
    skin = np.minimum(head, np.minimum(*hands))
    trousers = np.where(Z > hem + 0.015, np.maximum(trousers, top + 0.014), trousers)
    return {"top": top, "legs": trousers, "skin": skin, "hair": crown, "shoe": shoes}


FIGURES = {
    "a": figure(0.196, 0.174, 0.150, 0.166, 0.825, 0.174, (-1, 0.045), "short", 0.054),
    "b": figure(0.168, 0.150, 0.124, 0.168, 0.585, 0.196, (1, 0.020), "long", 0.046),
    "c": figure(0.188, 0.184, 0.176, 0.186, 0.880, 0.186, (1, 0.055), "tied", 0.056),
}


def at(field, points):
    index = [(points[:, k] - GRID[k][0]) / STEP for k in range(3)]
    return map_coordinates(field, index, order=1, mode="nearest")


def light(whole, points, normals):
    """Share of the sky a point can see, from how soon the surface closes in above it."""
    open_, reach = np.ones(len(points)), (0.025, 0.06, 0.12, 0.22)
    for s, weight in zip(reach, (0.30, 0.26, 0.22, 0.18)):
        room = np.clip(at(whole, points + normals * s) / s, 0, 1)
        open_ -= weight * (1 - room)
    down = np.clip(0.5 - 0.5 * normals[:, 2], 0, 1)
    return np.clip(open_ * (1 - 0.28 * down), 0.12, 1)


def shell(layers, key):
    """Surface of one garment without the parts that another one hides."""
    v, t, n, _ = marching_cubes(layers[key], 0.0, spacing=(STEP,) * 3)
    v = v + [g[0] for g in GRID]
    others = np.min([at(d, v) for k, d in layers.items() if k != key], axis=0)
    t = t[(others[t] > -0.011).any(1)]
    used, t = np.unique(t, return_inverse=True)
    return v[used], t.reshape(-1, 3)


def area(v, t):
    a, b, c = (v[t[:, k]] for k in range(3))
    return np.linalg.norm(np.cross(b - a, c - a), axis=1).sum() / 2


def reduced(name, v, t, count, smooth=4):
    ob = f.mesh_object(name, v, t, None)
    mod = ob.modifiers.new("smooth", "SMOOTH")
    mod.factor, mod.iterations = 0.5, smooth
    mod = ob.modifiers.new("reduce", "DECIMATE")
    mod.ratio = min(1, count / len(t))
    f.apply_modifiers(ob)
    ob.data.validate()
    ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons))
    return ob


def figures(palette):
    out = []
    for name, layers in FIGURES.items():
        whole = np.min(list(layers.values()), axis=0)
        shells = {key: shell(layers, key) for key in GARMENTS}
        # Reduced too far, hair and face cut through each other; more hair hides the seam.
        full = {**layers, "hair": layers["hair"] - 0.009}
        coarse = {key: shell(full, key) for key in GARMENTS}
        # Head, hands and shoes are what makes a figure a person, so they get more than their area.
        weight = {"top": 1.0, "legs": 0.9, "skin": 2.6, "hair": 1.5, "shoe": 1.7}
        areas = {k: area(*s) * weight[k] for k, s in shells.items()}
        for level, budget in LEVELS.items():
            parts = []
            least = {"skin": 150, "hair": 124} if level == "low" else {}
            spare = 1 - sum(least.values()) / budget
            rest = sum(a for k, a in areas.items() if k not in least)
            for key, (v, t) in (coarse if level == "low" else shells).items():
                count = least.get(key, budget * spare * areas[key] / rest)
                ob = palette.paint(reduced(key, v, t, count), key)
                me = ob.data
                co = np.array([x.co[:] for x in me.vertices])
                no = np.array([x.normal[:] for x in me.vertices])
                sky = light(whole, co, no)
                uv = me.uv_layers.active.data
                u = palette.uv(key)[0]
                for loop in me.loops:
                    uv[loop.index].uv = (u, sky[loop.vertex_index])
                parts.append(ob)
            out.append(f.join(f"person-{name}-{level}", parts))
        v, t, *_ = marching_cubes(whole + 0.012, 0.0, spacing=(STEP,) * 3)
        out.append(palette.paint(reduced(f"person-{name}-caster", v + [g[0] for g in GRID], t, 170), "top"))
    for ob in out:
        z = np.array([v.co.z for v in ob.data.vertices])
        if "caster" not in ob.name:
            ob.data.transform(Matrix.Translation((0, 0, -z.min())))
            scale = HEIGHT / (z.max() - z.min())
        ob.data.transform(Matrix.Scale(scale, 4))
    return out


def main():
    f.reset()
    # Swatches only so that the texture coordinates survive packing; the actor has the colours.
    palette = f.Palette("crowd", {key: ((150, 150, 150), 0.85, 0.0) for key in GARMENTS})
    f.export(f.WORK / "crowd.glb", figures(palette), scale=1.0)


if __name__ == "__main__":
    main()
