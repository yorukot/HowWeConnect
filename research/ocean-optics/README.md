# How clear ocean water takes away light

Retrieved on 2026-12-16. Values: `data/raw/ocean-optics/loss.json`. Sources in [brackets]: `data/sources/ocean-optics.json`.

## Result

| | Red | Green | Blue |
|---|---|---|---|
| Daylight, loss per meter of depth | 0.403 | 0.061 | 0.022 |
| Along a line of sight, loss per meter | 0.383 | 0.097 | 0.071 |

Calculated for linear sRGB by `scripts/data/build_ocean_optics.py`, for a chlorophyll of 0.05 mg/m³. Red is gone within some ten meters, then green, then blue. With 0.022 per meter, about one photon of blue light in four billion is left at 1,000 m.

## Evidence

- Absorption by pure water: measured, 380 to 700 nm [pope-fry-1997].
- Particles and dissolved matter of the open ocean: model for Case 1 water [oob-case-1].
- From a spectrum to red, green and blue: color-matching functions CIE 1931 [cvrl-cie-1931].

## Chosen by us

- Chlorophyll 0.05 mg/m³, for clear open ocean. No measurement near the coast was looked for, so the first meters may be drawn too clear.
- Scattering by the water itself, and the step from absorption to loss of daylight, are approximations that were not read from a source. The script says where.
- **The picture is not exposed like a camera.** Light is shown to the power of 0.33, so that the dark grows over 1,000 m and not over 200 m. From far away the water is drawn clearer than it is, or no slope could be seen. A little red and green stays with the blue below 60 m. All of this stands in `src/lib/ocean/optics.ts`.
- **The dark is not quite black.** Below the last daylight a very faint blue is added to the water, and some particles and the cable are drawn with a little light of their own, so that the movement can still be seen. The lamp lights the floor only near the bottom.

## Compared with photographs

Five pictures of NOAA's vehicle Deep Discoverer on the sea floor, from Wikimedia Commons, retrieved on 2026-12-16 and looked at only; no part of them is in the site. Four are marked as public domain, the first as CC BY-SA 2.0:

- Deep Discoverer (51816198671).jpg
- Deep Discoverer rippled bedforms April 2015.png
- Deep Discoverer seabed Puerto Rico 11 April 2025.png
- ROV Deep Discoverer climbs Guayanilla Canyon April 2015.png
- ROV and coral - Retriever Seamount.jpg

Taken from them: the pool of light is bright in the middle and falls off softly, lit mud turns blue-green with distance, and the dark around it is deep blue. Our pictures are less blue than these on purpose, so that mud and cable keep their own colors near the camera.

## What must not be said

- That the picture shows how bright it is at a depth, or how far one can see there.
- That these numbers were measured along the cable.

For the visitor, use the sentence of NOAA that is already recorded in `data/raw/ocean/panel.json`: light may be detected as far as 1,000 m down, but there is rarely any significant light beyond 200 m.

## Rejected

- Classes of water after Jerlov: the encyclopedia page that was tried does not exist (404), and the model above already gives whole spectra. Not used.
- Petzold's phase function: opened, not needed. Scattering is drawn without direction except for a factor from above to below.

## Open

- No measurement for the Philippine Sea was looked for. The budget for web search was used up; all pages were opened directly.

Searched by address only: omlc.org, oceanopticsbook.info, cvrl.ucl.ac.uk, noaa.gov. On Wikimedia Commons: "Deep Discoverer ROV" (other searches there were answered with "too busy" and not repeated).
