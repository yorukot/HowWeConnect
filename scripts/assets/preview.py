"""Studio render of a built model, for judging geometry and materials.

Run:  .venv/bin/python scripts/assets/preview.py MODEL.glb OUT.png AZIMUTH ELEVATION [DISTANCE] [PREFIX] [TARGET_X,Y,Z]
"""

import sys

import bpy
import numpy as np
from mathutils import Vector

path, out, az, el = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
dist = float(sys.argv[5]) if len(sys.argv) > 5 else 2.6
prefix = sys.argv[6] if len(sys.argv) > 6 else ""
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=path)
sc = bpy.context.scene
for o in list(sc.objects):
    if o.type == "MESH" and (("-mid" in o.name) != ("-mid" in prefix) or ("-low" in o.name) != ("-low" in prefix)):
        bpy.data.objects.remove(o)
obs = [o for o in sc.objects if o.type == "MESH"]
pts = np.array([o.matrix_world @ Vector(c) for o in obs for c in o.bound_box])
lo, hi = pts.min(0), pts.max(0)
centre = Vector((lo + hi) / 2)
size = float(np.linalg.norm(hi - lo))
if len(sys.argv) > 7:
    centre = Vector([float(v) for v in sys.argv[7].split(",")])
a, e = np.radians(az), np.radians(el)
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
sc.collection.objects.link(cam)
d = Vector((np.cos(a) * np.cos(e), np.sin(a) * np.cos(e), np.sin(e)))
cam.location = centre + d * size * dist
cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
cam.data.angle = np.radians(28)
cam.data.clip_start = size / 1000
sc.camera = cam
world = bpy.data.worlds.new("w")
sc.world = world
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (0.93, 0.92, 0.90, 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
for loc, power, s in (((-2.2, -1.2, 2.6), 60, 1.8), ((2.4, 1.6, 1.6), 22, 1.2)):
    light = bpy.data.lights.new("l", "AREA")
    light.energy = power * size * size
    light.size = s * size
    ob = bpy.data.objects.new("l", light)
    ob.location = centre + Vector(loc) * size
    ob.rotation_euler = (centre - ob.location).to_track_quat("-Z", "Y").to_euler()
    sc.collection.objects.link(ob)
if el > 0:
    bpy.ops.mesh.primitive_plane_add(size=size * 40, location=(centre.x, centre.y, lo[2]))
    m = bpy.data.materials.new("paper")
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.9, 0.89, 0.86, 1)
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.9
    bpy.context.object.data.materials.append(m)
sc.render.engine = "CYCLES"
sc.cycles.samples = 96
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1500, 1000
sc.view_settings.view_transform = "Standard"
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
