"""Shared tools for building the models: smooth outlines, height surfaces, export.

Pressed and cast parts are described as height fields over a plan view. A constrained
triangulation follows the contour lines of the field, so a few thousand triangles carry
the real curvature, and a normal map derived from the same field carries the rest.
All lengths are millimetres until export.
"""

import pathlib

import bpy
import contourpy
import numpy as np
import shapely
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree

ROOT = pathlib.Path(__file__).resolve().parents[2]
WORK = ROOT / ".work/assets"
FONTS = ROOT / "node_modules"


def smooth(points, rounds=3, closed=True):
    """Chaikin corner cutting: turns traced vertices into a fair curve."""
    p = np.asarray(points, float)
    for _ in range(rounds):
        q = np.roll(p, -1, 0) if closed else p[1:]
        a = p if closed else p[:-1]
        cut = np.empty((len(a) * 2, 2))
        cut[0::2] = 0.75 * a + 0.25 * q
        cut[1::2] = 0.25 * a + 0.75 * q
        p = cut if closed else np.vstack([p[:1], cut, p[-1:]])
    return shapely.Polygon(p) if closed else shapely.LineString(p)


def rounded(poly, r):
    """Rounds both convex and concave corners."""
    return poly.buffer(-r).buffer(2 * r).buffer(-r)


def rect(x0, y0, x1, y1, r=0):
    b = shapely.box(x0 + r, y0 + r, x1 - r, y1 - r)
    return b.buffer(r) if r else b


def circle(x, y, r):
    return shapely.Point(x, y).buffer(r, quad_segs=24)


class Plan:
    """A raster over a plan view: rows follow the first axis, columns the second."""

    def __init__(self, size_a, size_b, px_per_mm):
        self.size = (size_a, size_b)
        self.k = px_per_mm
        self.shape = (round(size_a * px_per_mm), round(size_b * px_per_mm))
        a = (np.arange(self.shape[0]) + 0.5) * size_a / self.shape[0]
        b = (np.arange(self.shape[1]) + 0.5) * size_b / self.shape[1]
        self.a, self.b = np.meshgrid(a, b, indexing="ij")

    def distance(self, geom):
        """Signed distance to a polygon boundary, negative inside."""
        geoms = getattr(geom, "geoms", [geom])
        pts = []
        for g in geoms:
            for ring in [g.exterior, *g.interiors]:
                n = max(8, int(ring.length / 0.03))
                pts.append(shapely.get_coordinates(ring.interpolate(np.linspace(0, 1, n), True)))
        tree = cKDTree(np.vstack(pts))
        d, _ = tree.query(np.column_stack([self.a.ravel(), self.b.ravel()]), workers=-1)
        shapely.prepare(geom)
        inside = shapely.contains_xy(geom, self.a.ravel(), self.b.ravel())
        return np.where(inside, -d, d).reshape(self.shape)

    def line_distance(self, line):
        n = max(8, int(line.length / 0.03))
        pts = shapely.get_coordinates(line.interpolate(np.linspace(0, 1, n), True))
        d, _ = cKDTree(pts).query(np.column_stack([self.a.ravel(), self.b.ravel()]), workers=-1)
        return d.reshape(self.shape)

    def sample(self, field, pts):
        pts = np.asarray(pts, float)
        ia = pts[:, 0] / self.size[0] * self.shape[0] - 0.5
        ib = pts[:, 1] / self.size[1] * self.shape[1] - 0.5
        return map_coordinates(field, [ia, ib], order=1, mode="nearest")

    def contours(self, field, level, tolerance):
        gen = contourpy.contour_generator(self.b, self.a, field)
        out = []
        for line in gen.lines(level):
            if len(line) < 6:
                continue
            ls = shapely.LineString(line[:, ::-1]).simplify(tolerance)
            if ls.length > 1.2:
                out.append(np.asarray(ls.coords))
        return out

    def slopes(self, field):
        da, db = np.gradient(field, self.size[0] / self.shape[0], self.size[1] / self.shape[1])
        return da, db


def ramp(d, width):
    """1 inside, 0 outside, with a rounded transition of `width` centred on d = 0."""
    t = np.clip(0.5 - d / width, 0, 1)
    return t * t * t * (t * (t * 6 - 15) + 10)


def surface(plan, field, outline, levels, tolerance=0.03, extra=()):
    """Triangulates a height field inside `outline`, following its contours."""
    verts, edges, index = [], [], {}

    def add(p):
        key = (round(p[0], 3), round(p[1], 3))
        if key not in index:
            index[key] = len(verts)
            verts.append(Vector(key))
        return index[key]

    def polyline(pts, closed=False):
        ids = [add(p) for p in pts]
        if closed:
            ids.append(ids[0])
        edges.extend((a, b) for a, b in zip(ids, ids[1:]) if a != b)

    for ring in [outline.exterior, *outline.interiors]:
        polyline(np.asarray(ring.coords)[:-1], True)
    inner = outline.buffer(-0.08)
    for level in levels:
        for line in plan.contours(field, level, tolerance):
            clipped = shapely.LineString(line).intersection(inner)
            for part in getattr(clipped, "geoms", [clipped]):
                if part.geom_type == "LineString" and len(part.coords) > 1:
                    polyline(np.asarray(part.coords))
    for line in extra:
        polyline(np.asarray(line.coords))
    co, _, faces, *_ = delaunay_2d_cdt(verts, edges, [], 0, 1e-5)
    pts = np.array([c[:] for c in co])
    tris = np.array([f[:] for f in faces if len(f) == 3])
    centre = pts[tris].mean(1)
    keep = shapely.contains_xy(outline, centre[:, 0], centre[:, 1])
    return pts, tris[keep], plan.sample(field, pts)


def normal_image(du, dv):
    """Tangent-space normal map from height slopes along image right and image up."""
    n = np.dstack([-du, -dv, np.ones_like(du)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return np.uint8(np.clip(np.round(n * 127.5 + 127.5), 0, 255))


def cavity(field, px_per_mm, radii=(0.6, 2.0, 6.0), gain=0.35):
    """Cheap ambient occlusion for a height field: how far a point lies below its surroundings."""
    ao = np.ones_like(field)
    for r in radii:
        low = gaussian_filter(field, r * px_per_mm) - field
        ao *= 1 - np.clip(low / r * gain, 0, 0.55)
    return ao


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def mesh_object(name, verts, faces, material, uv=None, normals=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    if uv is not None:
        layer = me.uv_layers.new(name="UVMap")
        loops = np.empty(len(me.loops), int)
        me.loops.foreach_get("vertex_index", loops)
        layer.data.foreach_set("uv", np.asarray(uv, float)[loops].ravel())
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    if normals is not None:
        me.normals_split_custom_set_from_vertices([tuple(map(float, n)) for n in normals])
    me.materials.append(material)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def orient(tris, pts, toward=1):
    """Makes triangle winding counter-clockwise in plan (or clockwise for `toward` = −1)."""
    a, b, c = (pts[tris[:, i]] for i in range(3))
    area = (b[:, 0] - a[:, 0]) * (c[:, 1] - a[:, 1]) - (b[:, 1] - a[:, 1]) * (c[:, 0] - a[:, 0])
    flip = area * toward < 0
    out = tris.copy()
    out[flip] = out[flip][:, ::-1]
    return out


def image(name, array):
    """Wraps a uint8 array (rows top to bottom) as a packed Blender image."""
    WORK.mkdir(parents=True, exist_ok=True)
    path = WORK / f"{name}.png"
    Image.fromarray(array).save(path)
    return bpy.data.images.load(str(path), check_existing=False)


def material(name, color=(1, 1, 1), rough=0.5, metal=0.0, base=None, normal=None, orm=None):
    """Principled material; `orm` packs occlusion, roughness and metalness as glTF expects."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes, links = m.node_tree.nodes, m.node_tree.links
    bsdf = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal

    def texture(img, data):
        node = nodes.new("ShaderNodeTexImage")
        node.image = img
        if data:
            img.colorspace_settings.name = "Non-Color"
        return node

    if base:
        links.new(texture(base, False).outputs["Color"], bsdf.inputs["Base Color"])
    if orm:
        split = nodes.new("ShaderNodeSeparateColor")
        links.new(texture(orm, True).outputs["Color"], split.inputs["Color"])
        links.new(split.outputs["Green"], bsdf.inputs["Roughness"])
        links.new(split.outputs["Blue"], bsdf.inputs["Metallic"])
    if normal:
        nm = nodes.new("ShaderNodeNormalMap")
        links.new(texture(normal, True).outputs["Color"], nm.inputs["Color"])
        links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return m


class Palette:
    """One material for every plain part: a strip of flat swatches for colour and finish."""

    def __init__(self, name, swatches):
        self.names = list(swatches)
        n = len(self.names)
        base = np.zeros((4, n * 4, 3), np.uint8)
        orm = np.zeros((4, n * 4, 3), np.uint8)
        for i, key in enumerate(self.names):
            color, rough, metal = swatches[key]
            base[:, i * 4 : i * 4 + 4] = color
            orm[:, i * 4 : i * 4 + 4] = (255, round(rough * 255), round(metal * 255))
        self.material = material(name, base=image(f"{name}-base", base), orm=image(f"{name}-orm", orm))

    def uv(self, key):
        return ((self.names.index(key) + 0.5) / len(self.names), 0.5)

    def paint(self, ob, key):
        me = ob.data
        layer = me.uv_layers.active or me.uv_layers.new(name="UVMap")
        layer.data.foreach_set("uv", list(self.uv(key)) * len(me.loops))
        me.materials.clear()
        me.materials.append(self.material)
        return ob


def apply_modifiers(ob):
    bpy.context.view_layer.objects.active = ob
    deps = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(deps))
    old = ob.data
    ob.modifiers.clear()
    ob.data = me
    bpy.data.meshes.remove(old)
    return ob


def prism(name, poly, z0, z1, mat, bevel=0.0, segments=2):
    """Extrudes a shapely polygon (holes allowed) and rounds its edges."""
    import bmesh

    bm = bmesh.new()
    loops = []
    for ring in [poly.exterior, *poly.interiors]:
        pts = np.asarray(ring.coords)[:-1]
        loops.append([bm.verts.new((x, y, z0)) for x, y in pts])
    es = []
    for loop in loops:
        for a, b in zip(loop, loop[1:] + loop[:1]):
            es.append(bm.edges.new((a, b)))
    geom = bmesh.ops.triangle_fill(bm, use_beauty=True, use_dissolve=False, edges=es)
    faces = [g for g in geom["geom"] if isinstance(g, bmesh.types.BMFace)]
    bmesh.ops.dissolve_limit(bm, angle_limit=0.01, verts=bm.verts[:], edges=[e for e in bm.edges if len(e.link_faces) == 2], delimit={"NORMAL"})
    faces = bm.faces[:]
    ext = bmesh.ops.extrude_face_region(bm, geom=faces)
    up = [g for g in ext["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=up, vec=(0, 0, z1 - z0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if mat:
        me.materials.append(mat)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = "ANGLE"
        mod.angle_limit = np.radians(30)
        mod.harden_normals = True
    ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons))
    auto_smooth(ob)
    return apply_modifiers(ob)


def auto_smooth(ob, degrees=32):
    for e in ob.data.edges:
        e.use_edge_sharp = False
    ob.data.set_sharp_from_angle(angle=np.radians(degrees))


def weighted(ob):
    """Large faces dominate vertex normals, which removes shading errors left by cuts."""
    mod = ob.modifiers.new("weighted", "WEIGHTED_NORMAL")
    mod.keep_sharp = True
    mod.weight = 100
    return apply_modifiers(ob)


def lathe(name, profile, mat, centre=(0, 0, 0), segments=32, axis="z"):
    """Revolves (radius, height) pairs; used for screws, hubs and bosses."""
    verts, faces = [], []
    n = len(profile)
    for i in range(segments):
        a = 2 * np.pi * i / segments
        for r, h in profile:
            verts.append((r * np.cos(a), r * np.sin(a), h))
    for i in range(segments):
        j = (i + 1) % segments
        for k in range(n - 1):
            faces.append((i * n + k, j * n + k, j * n + k + 1, i * n + k + 1))
    v = np.array(verts)
    if axis == "y":
        v = v[:, [0, 2, 1]] * [1, 1, -1]
    ob = mesh_object(name, v + np.asarray(centre), faces, mat)
    clean(ob)
    auto_smooth(ob)
    return ob


def clean(ob, dist=1e-4):
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=dist)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(ob.data)
    bm.free()


def boolean(ob, cutter, op="DIFFERENCE"):
    mod = ob.modifiers.new("cut", "BOOLEAN")
    mod.operation = op
    mod.solver = "EXACT"
    mod.object = cutter
    apply_modifiers(ob)
    bpy.data.objects.remove(cutter)
    return ob


def join(name, objects):
    objects = [o for o in objects if o]
    with bpy.context.temp_override(active_object=objects[0], selected_editable_objects=objects):
        bpy.ops.object.join()
    objects[0].name = name
    return objects[0]


def export(path, objects, centre=(0, 0, 0), scale=0.001):
    """Writes metres, +Y up, with the model standing on its origin."""
    for ob in objects:
        ob.data.transform(__import__("mathutils").Matrix.Translation(-Vector(centre)))
        ob.data.transform(__import__("mathutils").Matrix.Scale(scale, 4))
        ob.select_set(True)
    for ob in bpy.context.scene.objects:
        ob.select_set(ob in objects)
    path = pathlib.Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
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
    )
    tris = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objects}
    print(f"{path.name}: {sum(tris.values())} triangles {tris}, {path.stat().st_size / 1e6:.2f} MB")
