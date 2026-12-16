"""What the models of "How data travels" have in common: finishes, places, cables, shade.

Everything is modelled in metres, in Blender's axes (x east, y north, z up), at its final
place in the neighbourhood. `place` turns the coordinates of src/lib/travel/layout, which are
x east, y up, z south, into these. Names of objects become names of parts in the viewer.
"""

import json
import pathlib
import sys

import bpy
import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import forge as f  # noqa: E402

LAYOUT = f.ROOT / "src/lib/travel/layout"
layout = {p.stem: json.loads(p.read_text()) for p in LAYOUT.glob("*.json")}

# Colour as sRGB, roughness, metalness. Warm, light and matte: an exhibition model in daylight.
# Blue is missing on purpose: it belongs to the signal.
FINISHES = {
    "tile-ivory": ((226, 221, 209), 0.62, 0),
    "tile-sand": ((208, 199, 183), 0.62, 0),
    "tile-clay": ((186, 165, 149), 0.64, 0),
    "tile-grey": ((190, 190, 184), 0.62, 0),
    "concrete": ((203, 201, 193), 0.88, 0),
    "concrete-dark": ((158, 157, 151), 0.9, 0),
    "section": ((92, 92, 89), 0.95, 0),
    "plaster": ((238, 235, 227), 0.9, 0),
    "ceiling": ((243, 241, 235), 0.92, 0),
    "asphalt": ((150, 152, 151), 0.95, 0),
    "marking": ((240, 239, 233), 0.85, 0),
    "marking-yellow": ((214, 188, 122), 0.85, 0),
    "marking-red": ((190, 112, 98), 0.85, 0),
    "paving": ((211, 207, 197), 0.9, 0),
    "kerb": ((188, 186, 178), 0.9, 0),
    "soil": ((176, 162, 143), 1.0, 0),
    "soil-deep": ((158, 145, 128), 1.0, 0),
    "gravel": ((186, 180, 169), 1.0, 0),
    "leaf": ((158, 170, 142), 0.95, 0),
    "leaf-dark": ((132, 147, 120), 0.95, 0),
    "bark": ((139, 124, 109), 0.95, 0),
    "oak": ((201, 175, 140), 0.55, 0),
    "oak-dark": ((158, 130, 100), 0.55, 0),
    "floor": ((214, 193, 163), 0.5, 0),
    "textile": ((178, 184, 184), 0.98, 0),
    "textile-warm": ((204, 190, 170), 0.98, 0),
    "white": ((236, 235, 230), 0.45, 0),
    "white-matte": ((232, 231, 226), 0.7, 0),
    "grey": ((168, 171, 171), 0.5, 0),
    "graphite": ((74, 77, 80), 0.45, 0),
    "black": ((36, 38, 41), 0.4, 0),
    "screen": ((24, 27, 31), 0.16, 0),
    "glass": ((148, 164, 171), 0.12, 0),
    "aluminium": ((190, 194, 196), 0.36, 0.85),
    "steel": ((166, 170, 172), 0.42, 0.85),
    "stainless": ((204, 207, 208), 0.28, 0.9),
    "galvanised": ((176, 181, 182), 0.55, 0.7),
    "gold": ((206, 172, 104), 0.3, 1),
    "copper": ((190, 132, 100), 0.35, 1),
    "duct": ((186, 148, 118), 0.6, 0),
    "duct-grey": ((170, 173, 172), 0.6, 0),
    "cable-grey": ((196, 198, 197), 0.6, 0),
    "cable-black": ((48, 50, 53), 0.6, 0),
    "fiber-yellow": ((222, 190, 110), 0.5, 0),
    "fiber-white": ((234, 233, 228), 0.5, 0),
    "connector-green": ((120, 158, 132), 0.45, 0),
    "lamp-green": ((150, 196, 148), 0.4, 0),
}


def palette(name, *keys):
    """A strip of swatches with only the finishes that a model uses; keeps files small."""
    return f.Palette(name, {k: FINISHES[k] for k in (keys or FINISHES)})


def place(x, y, z):
    """Layout coordinates (x east, y up, z south) as Blender coordinates."""
    return (x, -z, y)


def rounded(points, bend, corner=8):
    """The same curve as `rounded` in src/lib/travel/path.ts; a test compares both."""
    p = [np.asarray(q, float) for q in points]
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        before, after = a - b, c - b
        start = b + before * min(0.5, bend / np.linalg.norm(before))
        end = b + after * min(0.5, bend / np.linalg.norm(after))
        for k in range(corner + 1):
            t = k / corner
            out.append(start * (1 - t) ** 2 + b * 2 * t * (1 - t) + end * t * t)
    out.append(p[-1])
    keep = [out[0]]
    for q in out[1:]:
        if np.sum((q - keep[-1]) ** 2) > 1e-12:
            keep.append(q)
    return np.array(keep)


def sweep(name, points, radius, finish, colours, sides=10):
    """A round cable along a line given in layout coordinates, with closed ends."""
    p = np.array([place(*q) for q in points])
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1)[:, None]
    up = np.array([0, 0, 1.0]) if abs(d[0][2]) < 0.9 else np.array([1.0, 0, 0])
    n = np.cross(d[0], up)
    n /= np.linalg.norm(n)
    verts = []
    for i in range(len(p)):
        # Carried along without twisting.
        n = n - d[i] * np.dot(n, d[i])
        n /= np.linalg.norm(n)
        b = np.cross(d[i], n)
        for k in range(sides):
            a = 2 * np.pi * k / sides
            verts.append(p[i] + radius * (np.cos(a) * n + np.sin(a) * b))
    faces = [
        (i * sides + k, i * sides + (k + 1) % sides, (i + 1) * sides + (k + 1) % sides, (i + 1) * sides + k)
        for i in range(len(p) - 1)
        for k in range(sides)
    ]
    faces += [tuple(range(sides))[::-1], tuple((len(p) - 1) * sides + k for k in range(sides))]
    ob = f.mesh_object(name, np.array(verts), faces, colours.material)
    f.clean(ob, 1e-6)
    f.auto_smooth(ob, 50)
    return colours.paint(ob, finish)


def cable(key, finish, colours, name=None, sides=10, thicker=1.0):
    """A cable of layout/cables.json at its true diameter, or `thicker` times that."""
    c = layout["cables"][key]
    return sweep(name or key, rounded(c["points"], c["bend"]), c["diameter"] / 2 * thicker, finish, colours, sides)


def shade(objects, distance=0.6, strength=0.75, samples=48):
    """Bakes ambient occlusion into vertex colours, which the viewer multiplies in.

    Light follows the vertices, so large faces next to others need some: subdivide a wall
    where a shelf meets it. Objects that are hidden in the render are ignored.
    """
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.render.threads_mode = "FIXED"
    scene.render.threads = 6
    world = scene.world or bpy.data.worlds.new("world")
    scene.world = world
    world.light_settings.distance = distance
    scene.render.bake.target = "VERTEX_COLORS"
    for ob in objects:
        me = ob.data
        layer = me.color_attributes.get("shade") or me.color_attributes.new("shade", "BYTE_COLOR", "CORNER")
        me.color_attributes.active_color = layer
        me.color_attributes.render_color_index = me.color_attributes.find("shade")
        for o in scene.objects:
            o.select_set(o == ob)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.bake(type="AO")
        n = len(layer.data)
        c = np.empty(n * 4, np.float32)
        layer.data.foreach_get("color", c)
        c = c.reshape(-1, 4)
        c[:, :3] = 1 - strength * (1 - np.clip(c[:, :3], 0, 1))
        c[:, 3] = 1
        layer.data.foreach_set("color", c.ravel())


def export(name, objects):
    """Writes .work/assets/<name>.glb in metres; `node scripts/assets/optimize.mjs` compresses it."""
    path = f.WORK / f"{name}.glb"
    path.parent.mkdir(parents=True, exist_ok=True)
    for ob in bpy.context.scene.objects:
        ob.select_set(ob in objects)
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_image_format="AUTO",
        export_tangents=False,
        export_animations=False,
        export_extras=False,
        export_vertex_color="ACTIVE",
        export_all_vertex_colors=False,
        export_active_vertex_color_when_no_material=False,
    )
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects}
    print(f"{path.name}: {sum(tris.values())} triangles {tris}, {path.stat().st_size / 1e6:.2f} MB")
