"""Makes the relief of the sea floor for src/lib/engine/actors/seabed.ts. Everything here is invented:
the large forms of the way come from the depth model (src/lib/ocean/profile.ts), these are the small ones.

Four tiles that repeat without a seam, each at one true size:
  seabed-grain    1.2 m   the skin of the mud: grains, pellets, holes of burrows, fine tracks
  seabed-ripple   6 m     ripples of sand made by waves, 14 cm from crest to crest
  seabed-form     24 m    low mounds, burrows with a hole on top, tracks several metres long
  seabed-rock     144 m   ledges, broken blocks and the mud that lies between them
Each file is one gray picture with four squares: slope towards +x, slope towards +z, height, tone. The
actor packs them into the four channels of one texture. And one table of heights:
  seabed-large    4,096 m gullies and spurs, 256 x 256 heights of 16 bits

The scales by which slopes and heights were squeezed into a byte go to src/lib/ocean/layout/seabed.json.
Run:  .venv/bin/python scripts/assets/build_seabed.py [--look DIR]
"""

import io
import json
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy import ndimage
from scipy.spatial import cKDTree

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "static/assets/textures"
LAYOUT = ROOT / "src/lib/ocean/layout/seabed.json"


def spectrum(n: int, size: float):
    """Wave numbers in cycles per metre of an n x n tile of `size` metres: along x, along z, length."""
    f = np.fft.fftfreq(n, d=size / n)
    fx, fz = np.meshgrid(f, f)
    return fx, fz, np.hypot(fx, fz)


def noise(rng, n, size, longest, shortest, slope=1.6, stretch=(1.0, 1.0)):
    """Periodic noise with waves between two lengths in metres, standard deviation 1."""
    fx, fz, _ = spectrum(n, size)
    f = np.hypot(fx * stretch[0], fz * stretch[1])
    f[0, 0] = 1
    amplitude = f**-slope / (1 + (1 / (longest * f)) ** 6) * np.exp(-((f * shortest) ** 2))
    amplitude[0, 0] = 0
    out = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * amplitude).real
    return out / out.std()


def blur(a, texels):
    return ndimage.gaussian_filter(a, texels, mode="wrap")


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def warp(a, dx, dz):
    """Moves a periodic field by offsets in texels."""
    n = a.shape[0]
    z, x = np.mgrid[0:n, 0:n].astype(float)
    return ndimage.map_coordinates(a, [z + dz, x + dx], order=1, mode="grid-wrap")


def distance(mask, reach):
    """Distance in texels to the nearest marked texel of a periodic picture, up to `reach`."""
    pad = reach + 2
    wide = np.pad(mask, pad, mode="wrap")
    return ndimage.distance_transform_edt(~wide)[pad:-pad, pad:-pad]


def track(rng, n, length, wander, start=None, heading=None):
    """The path of an animal that wanders: a chain of texels in a periodic picture."""
    mask = np.zeros((n, n), bool)
    x, z = start if start is not None else rng.uniform(0, n, 2)
    a = rng.uniform(0, 2 * np.pi) if heading is None else heading
    turn = 0.0
    for _ in range(int(length * 2)):
        turn += rng.normal(0, wander) - 0.03 * turn
        a += turn
        x += 0.5 * np.cos(a)
        z += 0.5 * np.sin(a)
        mask[int(z) % n, int(x) % n] = True
    return mask


def furrow(d, half):
    """Cross-section of a track: a groove with a low rim, by the distance from its middle."""
    t = d / half
    return -np.exp(-((t / 0.75) ** 2)) + 0.45 * np.exp(-(((t - 1.45) / 0.45) ** 2))


def burrows(rng, n, count, radius, spread, hole=0.28, rise=1.0):
    """Little cones with a hole, as a height between about -1 and 1, and the holes alone."""
    out = np.zeros((n, n))
    holes = np.zeros((n, n))
    for _ in range(count):
        r = radius * np.exp(rng.normal(0, spread))
        reach = int(np.ceil(r * 3.2))
        cx, cz = rng.uniform(0, n, 2)
        z, x = np.mgrid[-reach : reach + 1, -reach : reach + 1].astype(float)
        a = np.arctan2(z, x)
        uneven = 1 + 0.16 * np.sin(2 * a + rng.uniform(0, 6)) + 0.1 * np.sin(3 * a + rng.uniform(0, 6))
        d = np.hypot(x, z) / (r * uneven)
        s = r / radius
        ix, iz = (x + int(cx)).astype(int) % n, (z + int(cz)).astype(int) % n
        pit = np.exp(-((d / hole) ** 4))
        np.add.at(out, (iz, ix), s * (rise * np.exp(-((d / 0.8) ** 2)) - 1.1 * pit))
        np.add.at(holes, (iz, ix), pit)
    return out, np.clip(holes, 0, 1)


def grain(rng):
    """Deep-sea mud from a hand's width: soft, pitted, with pellets and thin tracks."""
    n, size = 1024, 1.2
    mm = n / (size * 1000)
    h = 1.5 * noise(rng, n, size, 0.3, 0.012, 1.5)
    lumps = noise(rng, n, size, 0.03, 0.006, 0.8)
    h += 0.55 * np.maximum(lumps, -0.6) + 0.2 * noise(rng, n, size, 0.009, 0.003, 0.3)
    tracks = np.zeros((n, n))
    for _ in range(7):
        half = rng.uniform(2.2, 4.5) * mm
        d = distance(track(rng, n, rng.uniform(450, 1100), 0.0035), int(half * 3) + 2)
        tracks += furrow(d, half) * half / mm * 0.42
    cones, holes = burrows(rng, n, 26, 9 * mm, 0.45)
    pits, small = burrows(rng, n, 190, 2.6 * mm, 0.35, hole=0.5, rise=0.35)
    h += tracks + 3.2 * cones + 1.3 * pits
    h -= h.mean()
    hollow = h - blur(h, 7 * mm)
    tone = 1 + 0.045 * noise(rng, n, size, 0.5, 0.02, 1.2) + 0.03 * noise(rng, n, size, 0.02, 0.002, 0.2)
    tone += 0.05 * np.clip(hollow, -2.5, 1.5)
    tone *= 1 - 0.5 * np.clip(holes + 0.7 * small, 0, 1)
    return size, h / 1000, tone


def ripple(rng):
    """Sand under waves: crests that split and join (Swift-Hohenberg equation), steep on top."""
    n, size, length = 512, 6.0, 0.14
    fx, fz, f = spectrum(n, size)
    q = f * length
    # Crests lie along z, across the way of the waves, and keep roughly to it.
    damp = (q**2 - 1) ** 2 + 0.55 * (fz * length) ** 2
    u = 0.1 * rng.standard_normal((n, n))
    step, drive = 0.5, 0.28
    for _ in range(420):
        u = np.fft.ifft2((np.fft.fft2(u + step * (drive * u - u**3))) / (1 + step * damp)).real
    u /= u.std() * 1.35
    u = warp(u, 5 * noise(rng, n, size, 3, 0.5), 5 * noise(rng, n, size, 3, 0.5))
    crest = np.exp(1.05 * u)
    crest = (crest - crest.mean()) / crest.std()
    patch = 0.72 + 0.28 * np.tanh(noise(rng, n, size, 4, 0.8, 1.2))
    h = 5.2 * crest * patch + 2.6 * noise(rng, n, size, 3, 0.3) + 0.35 * noise(rng, n, size, 0.08, 0.02, 0.6)
    tone = 1 + 0.035 * np.clip(crest, -1.5, 1.5) + 0.03 * noise(rng, n, size, 2, 0.1, 1.2)
    # Coarse grains and broken shell collect in the troughs.
    tone -= 0.05 * smoothstep(-0.4, -1.1, crest) * (0.5 + 0.5 * noise(rng, n, size, 0.3, 0.02, 0.5))
    return size, h / 1000, tone


def form(rng):
    """Mud of the plain from a few metres: low mounds, burrows, tracks."""
    n, size = 1024, 24.0
    cm = n / (size * 100)
    h = 3.4 * noise(rng, n, size, 9, 1.6, 2.2) + 0.3 * noise(rng, n, size, 0.8, 0.2, 1.4)
    for _ in range(11):
        half = rng.uniform(3.0, 6.0) * cm
        d = distance(track(rng, n, rng.uniform(350, 1100), 0.0022), int(half * 3) + 2)
        h += furrow(d, half) * rng.uniform(1.0, 2.0)
    cones, holes = burrows(rng, n, 64, 13 * cm, 0.5, hole=0.2)
    small, dots = burrows(rng, n, 260, 4 * cm, 0.35, hole=0.4, rise=0.5)
    h += 5.2 * cones + 1.4 * small
    h -= h.mean()
    tone = 1 + 0.085 * noise(rng, n, size, 11, 0.9, 1.7) + 0.02 * noise(rng, n, size, 0.6, 0.08, 0.7)
    tone += 0.018 * np.clip(h - blur(h, 12 * cm), -3, 2)
    tone *= 1 - 0.42 * np.clip(holes + 0.6 * dots, 0, 1)
    return size, h / 100, tone


def cells(rng, n, count):
    """Periodic cells round random points: a number for each cell, and the distance to its edge in texels."""
    at = rng.uniform(0, n, (count, 2))
    wide = np.concatenate([at + [i * n, j * n] for i in (-1, 0, 1) for j in (-1, 0, 1)])
    value = np.tile(rng.uniform(-1, 1, count), 9)
    z, x = np.mgrid[0:n, 0:n]
    far, which = cKDTree(wide).query(np.stack([x.ravel(), z.ravel()], 1), k=2)
    return value[which[:, 0]].reshape(n, n), (far[:, 1] - far[:, 0]).reshape(n, n) / 2


def rock(rng):
    """Outcrops of the slope: beds of stone end in long broken ledges that face down the way (+x). Blocks
    lie below them, and mud covers most of the rest."""
    n, size = 1024, 144.0
    m = n / size
    z, x = np.mgrid[0:n, 0:n] / n
    piece, seam = cells(rng, n, 2600)
    big, crack = cells(rng, n, 420)
    fine, split = cells(rng, n, 9000)
    ragged = 0.035 * big + 0.026 * piece + 0.01 * fine
    bend = 0.31 * noise(rng, n, size, 80, 16, 2.1) + 0.05 * noise(rng, n, size, 14, 3, 1.5)
    phase = 5 * x + bend + ragged
    saw = phase - np.floor(phase)  # 0 at the foot of a ledge, 1 on its edge; one bed is 29 m wide
    present = smoothstep(-0.1, 1.1, noise(rng, n, size, 64, 16, 1.9) + 0.25 * noise(rng, n, size, 14, 3, 1.4))
    tall = 3.1 * present * (0.8 + 0.2 * big)
    # The back of a bed climbs gently, then it breaks off. The face is cut into two steps.
    face = 1 - smoothstep(0.0, 0.022, saw)
    step_ = 1 - smoothstep(0.05, 0.07, saw + 0.02 * piece)
    bed = tall * (0.62 * smoothstep(0.1, 0.97, saw) + 0.38 * np.maximum(step_ * 0.9, smoothstep(0.3, 1.0, saw)))
    near_edge = np.exp(-(((1 - saw) / 0.16) ** 2)) + np.exp(-((saw / 0.075) ** 2))
    show = present * near_edge + 0.2 * noise(rng, n, size, 10, 1.2, 1.2) * present + 0.12 * piece * present
    bare = smoothstep(0.34, 0.46, show)
    rough = 0.16 * piece + 0.07 * fine + 0.09 * noise(rng, n, size, 2.4, 0.3, 1.1)
    joints = 1 - smoothstep(0.0, 1.6, np.minimum(np.minimum(seam * 1.3, crack), split * 2.2))
    stone = bed + rough - 0.34 * joints
    drape = 0.95 * noise(rng, n, size, 52, 9, 2.1) + 0.13 * noise(rng, n, size, 9, 2.4, 1.7)
    mud = blur(bed, 0.9 * m) + 0.12
    stone = np.where(bare > 0, stone, -9.0)
    # Blocks that fell from the ledges, the larger the nearer.
    blocks = np.full((n, n), -9.0)
    below = np.argwhere((present > 0.3) & (saw > 0.03) & (saw < 0.36))
    for k in rng.integers(0, len(below), 620):
        iz, ix = below[k]
        r = np.exp(rng.normal(-0.9, 0.5)) * m * (1.35 - 2.4 * saw[iz, ix])
        reach = int(np.ceil(r * 1.5)) + 1
        bz, bx = np.mgrid[-reach : reach + 1, -reach : reach + 1].astype(float)
        a, lean = rng.uniform(0, np.pi), rng.normal(0, 0.32, 2)
        u, v = bx * np.cos(a) + bz * np.sin(a), -bx * np.sin(a) + bz * np.cos(a)
        q = (np.abs(u) / r) ** 3.2 + (np.abs(v) / (r * rng.uniform(0.6, 0.95))) ** 3.2
        top = r * 0.85 * np.clip(1 - q, 0, 1) ** 0.4 + u * lean[0] + v * lean[1]
        at = ((bz + iz).astype(int) % n, (bx + ix).astype(int) % n)
        blocks[at] = np.maximum(blocks[at], np.where(q < 1, top / m - 0.25 * r / m, -9.0))
    foot = mud - 0.1
    stone = np.maximum(stone, foot + blocks)
    soft = 0.14
    k = np.clip(0.5 + 0.5 * (stone - mud) / soft, 0, 1) * np.maximum(bare, blocks > -8)
    h = drape + mud + (np.maximum(stone, mud - 0.5) - mud) * k
    bare = smoothstep(0.2, 0.9, blur(np.maximum(k, bare * 0.6), 0.6))
    h -= np.median(h)
    shade = np.clip((h - blur(h, 1.3 * m)) / 0.7, -1, 0.45)
    tone = 1 - 0.4 * bare + 0.2 * shade + 0.045 * noise(rng, n, size, 20, 0.4, 1.0)
    tone -= 0.09 * bare * (0.5 + 0.5 * piece) + 0.16 * bare * joints + 0.1 * face * present
    return size, h, tone


def large(rng):
    """Gullies and spurs that run down the slope, which is the direction of x. Standard deviation 1."""
    n, size = 256, 4096.0
    side = noise(rng, n, size, 1500, 260, 2.0, stretch=(3.2, 1.0))
    bend = 11 * noise(rng, n, size, 2400, 700, 2)
    ridged = 1 - np.abs(warp(side, np.zeros_like(bend), bend)) * 1.15
    small = 1 - np.abs(warp(noise(rng, n, size, 620, 120, 1.7, stretch=(2.5, 1.0)), bend, bend))
    h = 1.0 * ridged + 0.34 * small + 0.75 * noise(rng, n, size, 2200, 380, 2.2)
    h = blur(h, 1.1)
    return size, (h - h.mean()) / h.std()


def slopes(h, size):
    """By differences across the period, so that the tile has no seam."""
    d = 2 * size / h.shape[0]
    return (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / d, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / d


def save(name, size, h, tone, quality, look):
    dx, dz = slopes(h, size)
    steep = float(np.percentile(np.abs(np.stack([dx, dz])), 99.7))
    high = float(np.percentile(np.abs(h), 99.9))
    byte = lambda a, scale: np.clip(np.round(127.5 + 127.5 * a / scale), 0, 255).astype(np.uint8)  # noqa: E731
    light = np.clip(np.round(tone / 1.5 * 255), 0, 255).astype(np.uint8)
    sheet = np.block([[byte(dx, steep), byte(dz, steep)], [byte(h, high), light]])
    file = OUT / f"{name}.webp"
    buffer = io.BytesIO()
    Image.fromarray(sheet, "L").save(buffer, "WEBP", quality=quality, method=6)
    file.write_bytes(buffer.getvalue())
    print(f"{name}: {sheet.shape[0]} px, {len(buffer.getvalue()) / 1024:.0f} kB, "
          f"slope ±{steep:.3f}, height ±{high:.4f} m")
    if look:
        # Lit from the upper left and repeated twice, to judge the pattern and find a seam.
        nx, nz = -dx, -dz
        light = np.clip((0.75 - 0.5 * nx * -1 - 0.35 * nz * -1) / np.sqrt(1 + dx**2 + dz**2), 0, 1.4) * tone
        picture = np.clip(light / 1.3 * 255, 0, 255).astype(np.uint8)
        Image.fromarray(np.tile(picture, (2, 2))).resize((1100, 1100), Image.LANCZOS).save(
            pathlib.Path(look) / f"{name}.png")
    return {"size": size, "steep": round(steep, 5), "high": round(high, 5)}


def main():
    look = sys.argv[sys.argv.index("--look") + 1] if "--look" in sys.argv else None
    tiles = {}
    for name, make, quality, seed in (("grain", grain, 62, 11), ("ripple", ripple, 84, 12),
                                      ("form", form, 80, 13), ("rock", rock, 80, 14)):
        size, h, tone = make(np.random.default_rng(seed))
        tiles[name] = save(f"seabed-{name}", size, h, tone, quality, look)
    size, h = large(np.random.default_rng(15))
    high = float(np.abs(h).max())
    (OUT / "seabed-large.bin").write_bytes(np.round(h / high * 32767).astype("<i2").tobytes())
    tiles["large"] = {"size": size, "texels": h.shape[0], "high": round(high, 5)}
    if look:
        dx, dz = slopes(h * 40, size)
        Image.fromarray(np.clip((0.7 + 0.9 * dx + 0.6 * dz) * 180, 0, 255).astype(np.uint8)).resize(
            (1024, 1024), Image.BICUBIC).save(pathlib.Path(look) / "seabed-large.png")
    note = "Written by scripts/assets/build_seabed.py. Metres; size of each tile, and what the ends of a byte mean."
    LAYOUT.write_text(json.dumps({"note": note, "tiles": tiles}, indent="\t") + "\n")


if __name__ == "__main__":
    main()
