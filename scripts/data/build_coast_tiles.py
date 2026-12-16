"""Cuts the detailed coastline into tiles that the page loads only when someone looks closely.

The world is divided into 16 × 8 tiles of 22.5°. Each is a 2048² signed distance field:
0.5 on the shore, land above, ±24 texels (about ±29 km) from dark to bright. Tiles without
any coast are not written; `coast/index.json` lists which exist and which are all land.
Run:  .venv/bin/python scripts/data/build_coast_tiles.py
"""

import json
import pathlib
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

import land

OUT = land.ROOT / "static/assets/textures/coast"
COLS, ROWS, SIZE, FINE, PAD, SPREAD = 16, 8, 2048, 2, 56, 24
STEP = 360 / COLS


def tile(job):
    col, row = job
    n = (SIZE + 2 * PAD) * FINE
    margin = PAD / SIZE * STEP
    west, north = -180 + col * STEP, 90 - row * STEP
    m = land.mask((west - margin, north - STEP - margin, west + STEP + margin, north + margin), n, n)
    if m.all() or not m.any():
        return col, row, "land" if m.all() else "sea", 0
    d = distance_transform_edt(m) - distance_transform_edt(~m)
    d = (d - np.sign(d) * 0.5) / FINE
    d = d.reshape(n // FINE, FINE, n // FINE, FINE).mean((1, 3))[PAD:-PAD, PAD:-PAD]
    field = np.clip(0.5 + d / (2 * SPREAD), 0, 1)
    if field.min() == 1 or field.max() == 0:
        return col, row, "land" if field.min() == 1 else "sea", 0
    path = OUT / f"{col}-{row}.webp"
    Image.fromarray(np.uint8(np.round(field * 255))).save(path, quality=80, method=6)
    return col, row, "coast", path.stat().st_size


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.webp"):
        old.unlink()
    land.rings()
    with ProcessPoolExecutor(24) as pool:
        done = list(pool.map(tile, [(c, r) for r in range(ROWS) for c in range(COLS)]))
    index = {"columns": COLS, "rows": ROWS, "size": SIZE, "spread": SPREAD,
             "coast": [f"{c}-{r}" for c, r, kind, _ in done if kind == "coast"],
             "land": [f"{c}-{r}" for c, r, kind, _ in done if kind == "land"]}
    (land.ROOT / "src/lib/data/coast-tiles.json").write_text(json.dumps(index) + "\n")
    sizes = sorted(s for *_, kind, s in done if kind == "coast")
    print(f"{len(sizes)} tiles, {sum(sizes) / 1e6:.1f} MB, median {sizes[len(sizes) // 2] / 1024:.0f} kB, largest {sizes[-1] / 1024:.0f} kB")


if __name__ == "__main__":
    main()
