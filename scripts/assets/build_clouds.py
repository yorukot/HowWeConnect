"""Low cumulus of the open ocean, as pictures for impostors and as a field for a whole ocean.

Nothing is photographed or downloaded: every cloud is a volume of density, made of hundreds of
overlapping spheres with a flat base and frayed by noise. It is lit from six sides (right, left,
above, below, in front, behind, as seen by the camera), so the sun can be moved later by mixing the
six pictures. The scattering of light inside is approximated by a sum of ever softer shadows.

Writes to static/assets/textures:
  clouds-a.webp    light from the right, the left and above in R, G and B; what is covered in A
  clouds-b.webp    light from the front, from behind and from below
                   one row for every height of the camera (VIEWS), one column for every cloud
  cloud-map.webp   the field from above, one byte, 102.4 km square, repeats
  cloud-field.bin  the same clouds one by one: x, z (1/65536 of the square), metres in one unit of
                   the model, then column and strength as bytes

Run:  .venv/bin/python scripts/assets/build_clouds.py [--draft] [--field]
      --draft for coarse volumes, --field to lay out the field again with the clouds as they are
"""

import sys
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd

OUT = Path(__file__).resolve().parents[2] / "static/assets/textures"
KINDS = 8
TILE = 256
HALF = 1.12  # the picture reaches this far from the middle of the cloud, in units of the model
MIDDLE = 0.34  # height of that middle above the base
# Height in units of the model, number of towers, length of the line they stand on: wide and low
# ones, some that grow, and two that are falling apart.
SHAPES = (
    (0.42, 5, 0.8),
    (0.86, 5, 0.62),
    (0.3, 4, 0.85),
    (0.62, 6, 0.75),
    (0.5, 4, 0.6),
    (0.98, 4, 0.5),
    (0.3, 5, 0.9),
    (0.36, 5, 0.8),
)
TORN = (6, 7)
VIEWS = (-58, -22, -5, 7, 24, 50, 90)  # degrees above the horizon from which a cloud is looked at
DRAFT = "--draft" in sys.argv


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def noise(rng, shape, cells):
    """Smooth noise of about −1…1 with a given number of cells along the first axis."""
    n = [max(2, round(cells * s / shape[0])) + 3 for s in shape]
    grid = rng.standard_normal(n).astype(np.float32)
    axes = [np.linspace(1, m - 2, s, dtype=np.float32) for m, s in zip(n, shape)]
    out = grid
    for axis, at in enumerate(axes):
        # Separable interpolation with a cubic B-spline.
        i = np.floor(at).astype(int)
        f = (at - i).reshape([-1 if a == axis else 1 for a in range(3)])
        w = ((1 - f) ** 3 / 6, (3 * f**3 - 6 * f**2 + 4) / 6, (-3 * f**3 + 3 * f**2 + 3 * f + 1) / 6, f**3 / 6)
        out = sum(np.take(out, np.clip(i + k - 1, 0, out.shape[axis] - 1), axis) * w[k] for k in range(4))
    return out / 0.45


def volume(kind):
    """Density on a grid: x and z from −HALF to HALF, y (axis 1) from −0.12 to 1.18."""
    rng = np.random.default_rng(700 + kind)
    n = 112 if DRAFT else 208
    step = 2 * HALF / n
    ny = round(1.3 / step)
    x = (np.arange(n) + 0.5) * step - HALF
    y = (np.arange(ny) + 0.5) * step - 0.12
    # Towers stand on a wide, low foot: along a line, the strongest near its middle.
    tall, towers, long = SHAPES[kind]
    turn = rng.uniform(0, np.pi)
    balls = []
    for _ in range(towers * 4):
        t, aside = rng.uniform(-1, 1), rng.normal(0, 0.2)
        r = rng.uniform(0.1, 0.19) * (1.1 - 0.5 * abs(t))
        balls.append(
            (
                t * long * np.cos(turn) - aside * np.sin(turn),
                r * rng.uniform(0.1, 0.7),
                t * long * np.sin(turn) + aside * np.cos(turn),
                r,
            )
        )
    for i in range(towers):
        t = (i + rng.uniform(0.15, 0.85)) / towers * 2 - 1
        weight = (1 - 0.6 * t * t) * rng.uniform(0.6, 1.1)
        r = rng.uniform(0.15, 0.26) * (0.55 + 0.5 * weight)
        aside = rng.normal(0, 0.16)
        cx = t * long * 0.85 * np.cos(turn) - aside * np.sin(turn)
        cz = t * long * 0.85 * np.sin(turn) + aside * np.cos(turn)
        top = tall * weight
        h = r * 0.3
        while True:
            balls.append((cx, h, cz, r))
            if h + r >= top or r < 0.05:
                break
            h += r * rng.uniform(0.45, 0.75)
            r *= rng.uniform(0.72, 0.9)
            # The wind is stronger above than below.
            cx += rng.normal(0.02, 0.04)
            cz += rng.normal(0, 0.04)
    # Heads on heads, as on a cauliflower: more of them above than at the sides.
    reach = max(np.hypot(b[0], b[2]) + b[3] for b in balls) * 1.12
    balls = [(b[0] / reach, b[1], b[2] / reach, b[3] / reach**0.5) for b in balls]
    level = balls
    for count, share in ((11, 0.46), (8, 0.44)):
        grown = []
        for bx, by, bz, r in level:
            for _ in range(count):
                d = rng.normal(size=3)
                d[1] = abs(d[1]) * 1.1 - 0.25
                d /= np.linalg.norm(d)
                q = r * share * rng.uniform(0.65, 1.25)
                at = np.array((bx, by, bz)) + d * (r - q * 0.25)
                if at[1] > -0.02:
                    grown.append((*at, q))
        balls = balls + grown
        level = grown
    far = np.full((n, ny, n), 0.3, np.float32)
    for bx, by, bz, r in balls:
        reach = r + 0.2
        lo = [max(0, int((v - reach - o) / step)) for v, o in ((bx, -HALF), (by, -0.12), (bz, -HALF))]
        hi = [min(m, int((v + reach - o) / step) + 1) for v, o, m in ((bx, -HALF, n), (by, -0.12, ny), (bz, -HALF, n))]
        if any(a >= b for a, b in zip(lo, hi)):
            continue
        d = (
            np.sqrt(
                (x[lo[0] : hi[0], None, None] - bx) ** 2
                + (y[None, lo[1] : hi[1], None] - by) ** 2
                + (x[None, None, lo[2] : hi[2]] - bz) ** 2
            )
            - r
        )
        part = far[lo[0] : hi[0], lo[1] : hi[1], lo[2] : hi[2]]
        np.minimum(part, d, out=part)
    shape = far.shape
    # Puffs in the surface, finer and finer; then a fray that is strong where the air is drier.
    for cells, depth in ((9, 0.05), (19, 0.03), (41, 0.017), (83, 0.009)):
        far += depth * (np.abs(noise(rng, shape, cells)) * 1.5 - 0.75)
    fray = noise(rng, shape, 26) * 0.6 + noise(rng, shape, 55) * 0.4
    up = y[None, :, None]
    ragged = smooth(0.5, 0.05, up) * 0.85 + 0.15
    torn = kind in TORN
    far += np.clip(fray, -0.2, 2) * (0.075 if torn else 0.036) * ragged
    if torn:
        far += 0.05 * np.clip(noise(rng, shape, 13), -0.5, 2) + 0.035
    soft = (0.03 if torn else 0.012) + 0.05 * ragged
    density = smooth(0, 1, -far / soft)
    density *= 0.45 + 0.55 * smooth(0, 0.16, -far)
    # The level at which the rising air begins to condense: flat, not quite even.
    level0 = 0.022 * noise(rng, (n, 1, n), 7) + 0.012 * noise(rng, (n, 1, n), 23)
    density *= smooth(-0.02, 0.07, up - level0)
    return density.astype(np.float32), step


def lit(tau):
    """Light left at an optical depth: a sharp shadow and ever softer ones for light scattered often."""
    return 0.42 * np.exp(-tau) + 0.31 * np.exp(-0.3 * tau) + 0.27 * np.exp(-0.07 * tau)


def picture(density, step, elevation):
    """Six lights and the cover of a cloud, as seen from one height."""
    n = TILE
    deep = 96 if DRAFT else 144
    e = np.radians(elevation)
    # Axes of the picture in the model: right, up, towards the camera.
    right = np.array((1, 0, 0))
    toward = np.array((0, np.sin(e), np.cos(e)))
    up = np.cross(toward, right)
    u = ((np.arange(n) + 0.5) / n * 2 - 1) * HALF
    w = ((np.arange(deep) + 0.5) / deep * 2 - 1) * HALF
    X = u[None, :, None]
    Y = -u[:, None, None]
    Z = w[None, None, :]
    at = [X * right[i] + Y * up[i] + Z * toward[i] + (0, MIDDLE, 0)[i] for i in range(3)]
    at = np.stack([np.broadcast_to(a, (n, n, deep)) for a in at]).astype(np.float32)
    origin = (-HALF, -0.12, -HALF)
    for i in range(3):
        at[i] = (at[i] - origin[i]) / step - 0.5
    d = nd.map_coordinates(density, at, order=1, mode="constant", prefilter=False)
    thick = 34.0  # optical depth of one unit of full density
    across, along = 2 * HALF / n * thick, 2 * HALF / deep * thick
    ahead = np.cumsum(d[:, :, ::-1], 2)[:, :, ::-1] - d * 0.5  # between here and the camera
    seen = np.exp(-ahead * along) * (1 - np.exp(-d * along))
    cover = seen.sum(2)
    lights = []
    for axis, flip, unit in ((1, 1, across), (1, 0, across), (0, 0, across), (2, 1, along), (2, 0, along), (0, 1, across)):
        # right, left, above, front, behind, below
        run = np.flip(np.cumsum(np.flip(d, axis), axis), axis) if flip else np.cumsum(d, axis)
        lights.append((seen * lit((run - d * 0.5) * unit)).sum(2) / np.maximum(cover, 1e-4))
    return np.stack([*lights, cover], 2)


def spread(rgb, alpha):
    """Carries colours outwards into what is clear, so that no dark rim is mixed in later."""
    solid = alpha > 0.04
    i = nd.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    near = rgb[i[0], i[1]]
    return np.where(solid[..., None], rgb, nd.gaussian_filter(near, (2, 2, 0)))


def cloud(kind):
    density, step = volume(kind)
    rows = []
    for view in VIEWS:
        p = picture(density, step, view)
        p[..., :6] = spread(p[..., :6], p[..., 6])
        # Nothing may touch the edge of its tile.
        e = np.abs((np.arange(TILE) + 0.5) / TILE * 2 - 1)
        rim = smooth(0.995, 0.93, e)
        p[..., 6] *= rim[None, :] * rim[:, None]
        rows.append(p)
    print("cloud", kind, flush=True)
    return np.concatenate(rows, 0)


def field(tops):
    """Clouds on a square that repeats: in streets along the wind, gathered in places."""
    rng = np.random.default_rng(31)
    size, n = 102_400.0, 1024
    wave = np.fft.fftfreq(n, size / n)
    kx, kz = np.meshgrid(wave, wave)

    def waves(low, high, squeeze=1.0, bearing=0.0):
        a, b = kx * np.cos(bearing) + kz * np.sin(bearing), -kx * np.sin(bearing) + kz * np.cos(bearing)
        k = np.hypot(a * squeeze, b) + 1e-12
        band = np.exp(-((np.log(k * np.sqrt(low * high)) / np.log(high / low) * 2) ** 2))
        f = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * band).real
        return f / f.std()

    streets = waves(4200, 8200, 3.2, np.radians(-12))
    places = waves(14_000, 42_000)
    wish = np.clip(0.36 + 0.4 * streets + 0.34 * places, 0.01, 1.4)
    clouds = []
    cell = 1600
    grid = {}
    for _ in range(120_000):
        x, z = rng.uniform(0, size, 2)
        want = wish[int(z / size * n) % n, int(x / size * n) % n]
        if rng.uniform(0, 1.4) > want:
            continue
        scale = 330 + 600 * rng.exponential(0.7) * (0.45 + 0.65 * want)
        if scale > 1500:
            continue
        key = (int(x / cell), int(z / cell))
        m = int(size / cell)
        free = True
        for i in range(-2, 3):
            for j in range(-2, 3):
                for ox, oz, os in grid.get(((key[0] + i) % m, (key[1] + j) % m), ()):
                    dx = (x - ox + size / 2) % size - size / 2
                    dz = (z - oz + size / 2) % size - size / 2
                    if dx * dx + dz * dz < (0.5 * (scale + os)) ** 2:
                        free = False
        if not free:
            continue
        grid.setdefault(key, []).append((x, z, scale))
        strength = np.clip(0.12 + 0.62 * want + rng.normal(0, 0.16), 0.02, 1)
        clouds.append((x, z, scale, int(rng.integers(KINDS)), strength))
        if len(clouds) >= 5000:
            break
    clouds.sort(key=lambda c: -c[2])  # whoever looks for large ones can stop early
    print(len(clouds), "clouds")
    fine = 2
    canvas = np.zeros((n * fine, n * fine), np.float32)
    per = n * fine / size
    for x, z, scale, kind, strength in clouds:
        px = max(3, round(2 * HALF * scale * per))
        top = np.asarray(Image.fromarray(tops[kind]).resize((px, px), Image.BOX if px < TILE else Image.BILINEAR))
        iz = (round(z * per - px / 2) + np.arange(px)) % (n * fine)
        ix = (round(x * per - px / 2) + np.arange(px)) % (n * fine)
        part = np.ix_(iz, ix)
        canvas[part] = np.maximum(canvas[part], top * (0.3 + 0.7 * strength))
    canvas = canvas.reshape(n, fine, n, fine).mean((1, 3))
    print("covered", float((canvas > 0.25).mean()))
    Image.fromarray((np.clip(canvas, 0, 1) * 255).round().astype(np.uint8)).save(
        OUT / "cloud-map.webp", quality=82, method=6
    )
    record = np.zeros(len(clouds), np.dtype([("x", "<u2"), ("z", "<u2"), ("scale", "<u2"), ("kind", "u1"), ("strength", "u1")]))
    for i, (x, z, scale, kind, strength) in enumerate(clouds):
        record[i] = (int(x / size * 65536), int(z / size * 65536), round(scale), kind, round(strength * 255))
    (OUT / "cloud-field.bin").write_bytes(record.tobytes())


def main():
    row = VIEWS.index(90) * TILE
    if "--field" in sys.argv:
        cover = np.asarray(Image.open(OUT / "clouds-a.webp"))[..., 3] / 255
        return field([cover[row : row + TILE, k * TILE : (k + 1) * TILE].astype(np.float32) for k in range(KINDS)])
    with Pool(4) as pool:
        columns = pool.map(cloud, range(KINDS))
    sheet = np.concatenate(columns, 1)
    lights, cover = np.clip(sheet[..., :6], 0, 1), np.clip(sheet[..., 6], 0, 1)
    print("brightest", np.percentile(lights[cover > 0.5], [50, 99, 99.9], axis=0).round(2).tolist())
    byte = lambda a: (a * 255).round().astype(np.uint8)  # noqa: E731
    # The square root spends the bits where the eye sees them.
    a = np.dstack([byte(np.sqrt(lights[..., :3])), byte(cover)])
    Image.fromarray(a, "RGBA").save(OUT / "clouds-a.webp", quality=80, alpha_quality=80, method=6, exact=True)
    Image.fromarray(byte(np.sqrt(lights[..., 3:6]))).save(OUT / "clouds-b.webp", quality=76, method=6)
    field([cover[row : row + TILE, k * TILE : (k + 1) * TILE].astype(np.float32) for k in range(KINDS)])
    for name in ("clouds-a.webp", "clouds-b.webp", "cloud-map.webp", "cloud-field.bin"):
        print(name, (OUT / name).stat().st_size)


if __name__ == "__main__":
    main()
