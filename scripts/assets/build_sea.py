"""The small waves of the sea: one square of slopes that repeats, used in several sizes.

The slopes of wind waves spread evenly over all lengths between a few centimetres and some tens of
metres, so the same square serves for ripples and for what is seen from a kilometre up. Waves
run towards +x, with a spread, and their crests are drawn together as those of real ones are.

Writes static/assets/textures/sea.webp, 512 px, without loss, values not colours:
  R, G  slope towards +x and towards +y (down in the picture), 0.5 is level
  B     foam: a net of threads between bubbles; a share c of the square lies above 1 − c

Run:  .venv/bin/python scripts/assets/build_sea.py
"""

from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree

OUT = Path(__file__).resolve().parents[2] / "static/assets/textures/sea.webp"
N = 512
# Slopes are written in units of their own spread, up to this many of them.
REACH = 3.6


def band(rng, low, high, power, spread):
    """A field whose energy lies between `low` and `high` waves across the square."""
    k = np.fft.fftfreq(N, 1 / N)
    kx, ky = np.meshgrid(k, k)
    r = np.hypot(kx, ky)
    r[0, 0] = 1
    edge = np.clip((r - low * 0.6) / (low * 0.4), 0, 1) * np.clip((high - r) / (high * 0.3), 0, 1)
    along = np.clip(kx / r, 0, 1) ** spread if spread else 1
    # Short waves run in all directions, long ones with the wind.
    blur = np.clip(np.log2(r / low) / np.log2(high / low), 0, 1)
    way = along * (1 - 0.55 * blur) + 0.55 * blur if spread else 1
    a = rng.standard_normal((N, N)) + 1j * rng.standard_normal((N, N))
    spectrum = a * r**-power * edge * way
    spectrum[0, 0] = 0
    return spectrum, kx, ky, r


def slopes(rng):
    spectrum, kx, ky, r = band(rng, 5, 200, 2.0, 2.5)
    h = np.fft.ifft2(spectrum).real
    dx = np.fft.ifft2(1j * kx / r * spectrum).real
    dy = np.fft.ifft2(1j * ky / r * spectrum).real
    steep = np.fft.ifft2(1j * kx * 2 * np.pi / N * spectrum).real.std()
    chop = 0.62 / steep  # crests move together, as far as the steepest do not fold
    chop *= 0.5
    yy, xx = np.mgrid[0:N, 0:N].astype(float)
    at = [yy, xx]
    for _ in range(6):
        sx = nd.map_coordinates(dx, at, order=1, mode="grid-wrap")
        sy = nd.map_coordinates(dy, at, order=1, mode="grid-wrap")
        at = [yy + chop * sy, xx + chop * sx]
    h = nd.map_coordinates(h, at, order=3, mode="grid-wrap")
    f = np.fft.fft2(h)
    gx = np.fft.ifft2(1j * kx * f).real
    gy = np.fft.ifft2(1j * ky * f).real
    unit = np.sqrt((gx**2 + gy**2).mean() / 2)
    return gx / unit, gy / unit


def threads(rng, count):
    """Distance to the walls between bubbles, over a square that repeats."""
    points = rng.uniform(0, N, (count, 2))
    tiled = np.concatenate([points + (i * N, j * N) for i in (-1, 0, 1) for j in (-1, 0, 1)])
    yy, xx = np.mgrid[0:N, 0:N]
    wx, wy = (np.fft.ifft2(band(rng, 3, 40, 1.6, 0)[0]).real for _ in range(2))
    warp = N / np.sqrt(count) * 0.35
    q = np.stack([yy + warp * wy / wy.std(), xx + warp * wx / wx.std()], -1)
    d, _ = cKDTree(tiled).query(q.reshape(-1, 2), k=2)
    size = N / np.sqrt(count)
    return ((d[:, 1] - d[:, 0]) / size).reshape(N, N)


def foam(rng):
    wall = np.exp(-threads(rng, 260) * 6.5) * 0.6 + np.exp(-threads(rng, 1500) * 5) * 0.4
    patch = np.fft.ifft2(band(rng, 2, 60, 1.5, 0)[0]).real
    patch /= patch.std()
    v = wall * 1.5 + patch * 0.75
    rank = np.empty(N * N)
    rank[np.argsort(v.ravel())] = np.linspace(0, 1, N * N)
    return rank.reshape(N, N)


def main():
    rng = np.random.default_rng(5)
    gx, gy = slopes(rng)
    b = nd.gaussian_filter(foam(rng), 0.6, mode="wrap")
    rgb = np.dstack([0.5 + 0.5 * gx / REACH, 0.5 + 0.5 * gy / REACH, b])
    Image.fromarray((np.clip(rgb, 0, 1) * 255).round().astype(np.uint8)).save(OUT, lossless=True, quality=100, method=6)
    print("sea.webp", OUT.stat().st_size, "skew", float((gx**3).mean()), "over", float((np.abs(gx) > REACH).mean()))


if __name__ == "__main__":
    main()
