"""How fast sea water takes away red, green and blue light: writes src/lib/data/ocean-optics.json.

Absorption by pure water: Pope and Fry 1997. Particles and dissolved matter of open ocean water:
"New IOP model for Case 1 water" of the Ocean Optics Web Book (Bricaud et al. 1998; Morel et al. 2002).
Chlorophyll is 0.05 mg/m3, which is our choice for clear subtropical water. Two small terms are our own
approximations and not read from a source: scattering by the water itself, and the step from
absorption to the loss of daylight (mean cosine 0.86, 1 % of the scattering by particles goes
backwards). Both change the result for blue light by a few per cent. The spectra are weighted
with the colour-matching functions CIE 1931, turned into linear sRGB, and one loss per metre is fitted
to each channel where that channel still has light.

The tables are fetched once into data/raw/cache/ocean-optics, which is not committed.
Run:  .venv/bin/python scripts/data/build_ocean_optics.py
"""

import json
import pathlib
import urllib.request

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/raw/cache/ocean-optics"
OUT = ROOT / "src/lib/data/ocean-optics.json"
FILES = {
    "pope97.txt": "https://omlc.org/spectra/water/data/pope97.txt",
    "AEmidUVabs.txt": "https://www.oceanopticsbook.info/packages/iws_l2h/conversion/files/AEmidUVabs.txt",
    "ciexyz31_1.csv": "http://cvrl.ucl.ac.uk/database/data/cmfs/ciexyz31_1.csv",
}
CHLOROPHYLL = 0.05
TO_SRGB = np.array([[3.2406, -1.5372, -0.4986], [-0.9689, 1.8758, 0.0415], [0.0557, -0.2040, 1.0570]])
WHITE = np.array([0.9505, 1.0, 1.0890])


def table(name, columns):
    file = CACHE / name
    if not file.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(FILES[name], headers={"User-Agent": "internet-research/1.0"})
        file.write_bytes(urllib.request.urlopen(request, timeout=60).read())
    rows = []
    for line in file.read_text("latin1").splitlines():
        try:
            row = [float(x) for x in line.replace(",", " ").split()]
        except ValueError:
            continue
        if len(row) == columns and row[0] >= 300:
            rows.append(row)
    return np.array(rows).T


def main():
    wave = np.arange(390, 701, 2.5)
    pure = table("pope97.txt", 2)
    specific = table("AEmidUVabs.txt", 3)
    cie = table("ciexyz31_1.csv", 4)
    particles = np.interp(wave, specific[0], specific[1]) * CHLOROPHYLL ** np.interp(
        wave, specific[0], specific[2])
    dissolved = 0.2 * np.interp(440, wave, particles) * np.exp(-0.014 * (wave - 440))
    absorbed = np.interp(wave, pure[0], pure[1] * 100) + particles + dissolved
    # By the water itself (our approximation), and by particles.
    by_water = 0.0019 * (550 / wave) ** 4.32
    by_particles = 0.416 * CHLOROPHYLL**0.766 * (550 / wave)
    along = absorbed + by_water + by_particles
    # Daylight: absorption and scattering backwards, over the mean cosine of the light going down.
    down = (absorbed + 0.5 * by_water + 0.01 * by_particles) / 0.86
    match = np.stack([np.interp(wave, cie[0], cie[i]) for i in (1, 2, 3)])
    reference = match.sum(1)

    def rgb(spectrum):
        return TO_SRGB @ (match @ spectrum / reference * WHITE)

    def fit(loss, where):
        out = []
        for channel, (a, b) in enumerate(where):
            s = np.linspace(a, b, 24)
            light = np.array([rgb(np.exp(-loss * x))[channel] for x in s])
            out.append(round(float(-(s @ np.log(light)) / (s @ s)), 4))
        return out

    result = {
        "note": "Written by scripts/data/build_ocean_optics.py. Loss per metre of red, green and blue "
        "(linear sRGB) in clear ocean water, chlorophyll 0.05 mg/m3.",
        "daylight": fit(down, ((0.2, 3), (1, 50), (1, 400))),
        "path": fit(along, ((0.2, 4), (1, 30), (1, 60))),
    }
    OUT.write_text(json.dumps(result, indent="\t") + "\n")
    print(json.dumps(result, indent=1))
    for nm in (475, 550, 650):
        print(nm, "nm  daylight", round(float(np.interp(nm, wave, down)), 4), " path",
              round(float(np.interp(nm, wave, along)), 4))


if __name__ == "__main__":
    main()
