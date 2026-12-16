"""Renders one repeating course of the drive stack from all four sides, and its top.

The result tiles vertically every 19.99 mm and wraps around the drive, so any number of
stacked drives can be drawn as a single box.
Run after build_hdd.py:  .venv/bin/python scripts/assets/bake_stack.py
"""

import sys

import bpy
import numpy as np
from PIL import Image

sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
import forge as f  # noqa: E402

L, W, H = 0.14699, 0.1016, 0.01999
ROWS, TOTAL = 128, 2048


def main():
    f.reset()
    bpy.ops.import_scene.gltf(filepath=str(f.WORK / "hdd.glb"))
    sc = bpy.context.scene
    for o in list(sc.objects):
        if "-mid" in o.name:
            bpy.data.objects.remove(o)
    for o in list(sc.objects):
        if o.type != "MESH":
            continue
        for k in range(-3, 4):
            if k:
                c = o.copy()
                c.location.z += k * H
                sc.collection.objects.link(c)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    sc.collection.objects.link(cam)
    sc.camera = cam
    world = bpy.data.worlds.new("w")
    sc.world = world
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 256
    sc.cycles.use_denoising = True
    sc.view_settings.view_transform = "Standard"
    sc.render.film_transparent = True  # gaps between drives look into shadow, not sky
    strips = []
    perimeter = 2 * (L + W)
    # Counter-clockwise seen from above: south (−Y), east (+X), north (+Y), west (−X).
    for size, pos, rot in (
        (L, (0, -1, 0), 0),
        (W, (1, 0, 0), 90),
        (L, (0, 1, 0), 180),
        (W, (-1, 0, 0), 270),
    ):
        px = round(TOTAL * size / perimeter)
        sc.render.resolution_x = px * 2
        sc.render.resolution_y = ROWS * 2
        sc.render.pixel_aspect_y = 1.0
        # Orthographic scale spans the width; pixel aspect stretches the height to one course.
        cam.data.ortho_scale = size
        sc.render.pixel_aspect_x = 1.0
        sc.render.pixel_aspect_y = (H / (ROWS * 2)) / (size / (px * 2))
        cam.location = (pos[0], pos[1], H / 2)
        cam.rotation_euler = (np.pi / 2, 0, np.radians(rot))
        path = f.WORK / f"strip-{rot}.png"
        sc.render.filepath = str(path)
        bpy.ops.render.render(write_still=True)
        shot = Image.open(path).convert("RGBA")
        dark = Image.new("RGBA", shot.size, (38, 39, 41, 255))
        strips.append(Image.alpha_composite(dark, shot).convert("RGB").resize((px, ROWS), Image.LANCZOS))
    sheet = Image.new("RGB", (sum(s.width for s in strips), ROWS))
    x = 0
    for s in strips:
        sheet.paste(s, (x, 0))
        x += s.width
    sheet = sheet.resize((TOTAL, ROWS), Image.LANCZOS)
    out = f.ROOT / "static/assets/textures"
    out.mkdir(parents=True, exist_ok=True)
    sheet.save(out / "stack-side.webp", quality=90, method=6)
    sheet.save(f.WORK / "stack-side.png")
    mean = np.asarray(sheet).mean((0, 1))

    # The top drive seen from above, for blocks of stacks too numerous to model.
    for o in list(sc.objects):
        if o.type == "MESH" and o.location.z > H / 2:
            bpy.data.objects.remove(o)
    sc.render.resolution_x, sc.render.resolution_y = 1024, round(1024 * W / L)
    sc.render.pixel_aspect_x = sc.render.pixel_aspect_y = 1.0
    cam.data.ortho_scale = L
    cam.location, cam.rotation_euler = (0, 0, 1), (0, 0, 0)
    path = f.WORK / "stack-top.png"
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    shot = Image.open(path).convert("RGBA")
    dark = Image.new("RGBA", shot.size, (38, 39, 41, 255))
    top = Image.alpha_composite(dark, shot).convert("RGB").resize((512, 512), Image.LANCZOS)
    top.save(out / "stack-top.webp", quality=84, method=6)
    print("stack-top.webp", (out / "stack-top.webp").stat().st_size, "bytes")
    print("stack-side.webp", sheet.size, (out / "stack-side.webp").stat().st_size, "bytes, mean colour", mean.round(1))


if __name__ == "__main__":
    main()
