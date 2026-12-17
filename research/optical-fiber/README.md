# Optical fiber: size, speed and light

Checked on 2026-12-16. Values for scripts are in `data/raw/ocean/cable.json` under `fiber` and `light`, source records in `data/sources/ocean-cable.json`, except `nist-speed-of-light` (`data/sources/connectivity-panel.json`) and `fcc-da-22-141` (`data/sources/ocean-pacific-light.json`).

## Result

- **Speed.** Light moves through a submarine fiber at about **204,600 km/s**, 68 percent of its speed in a vacuum. "About 200,000 kilometers per second" is a good rounded figure. "Nearly 200,000" is wrong, because it says less than 200,000.
- **Time.** 12,000 km of fiber take 58.6 ms one way. With the rounded speed it is 60 ms. "About 60 milliseconds" holds for both.
- **Light.** The signals are infrared, around 1550 nm, and invisible. They are not flashes of blue light, and they do not bounce from side to side.
- **Capacity.** Many wavelengths share one fiber. 240 channels of 100 Gbit/s make the 24 Tbit/s of a fiber pair, as designed for the Pacific Light cable. A pair is two fibers, one for each direction.

## Speed

A signal moves with the *group* index of the fiber, not with the refractive index.

| | Index | Speed | 12,000 km | Source |
|---|---|---|---|---|
| Vacuum | 1 | 299,792 km/s | 40.0 ms | [nist-speed-of-light] |
| Submarine fiber, data sheet, 1550 nm | group index 1.465 | **204,636 km/s** | **58.6 ms** | [lightera-scuba-125] |
| Pure silica glass, 1550 nm | group index 1.4626 | 204,972 km/s | 58.5 ms | [malitson-1965], our calculation |
| Figure on screen | 1.499 | 200,000 km/s | 60 ms | our rounding |

Calculation: 299,792.458 km/s divided by 1.465 is 204,636.49 km/s, so 204,636 (as `speed` in `data/raw/ocean/cable.json`); divided by 1.4626 it is 204,972.28 km/s. The rounded figure is 2.3 percent too low. There and back: 117 ms, or 120 ms with the rounded speed.

The refractive index of silica at 1550 nm is 1.444. Using it for the speed would give 207,600 km/s, which is wrong for a signal.

This is the time in the glass only. Amplifiers, equipment at both ends and cables on land add to it. The fiber is also slightly longer than its cable, by 0.05 to 0.4 percent in one design [hengtong-wo2021003805].

## Size

Data sheet of one submarine fiber of the category ITU-T G.654.D, TeraWave SCUBA 125 [lightera-scuba-125]. The category is "recommended for higher bit-rate submarine systems" [itu-g654-2024].

| Part | Value | Note |
|---|---|---|
| Coating | 240 to 250 µm, without color | We opened no document with 200 µm for a submarine fiber |
| Cladding, glass | 125.0 ± 0.7 µm | The same in all telecommunications fibers [itu-optical-manual-2009] |
| Width of the light (mode field) | 12.3 µm | G.654.D allows 11.5 to 15.0 µm |
| Effective area | 125 µm² | 153 µm² in a larger type [lightera-scuba-150] |
| Core | silica; diameter not published | Draw about 12 µm and say "about" |
| Loss | 0.149 dB/km or less | Limit in G.654.D: 0.20 dB/km |

Proportions for the magnified view: the light is one tenth as wide as the glass, the glass half as wide as the coated fiber. The cable is 68 times as thick as a coated fiber.

**Amplifiers.** After 70 km about 9 percent of the light is left, after 100 km about 3 percent. One sentence for the panel: "Every 70 to 100 kilometers an amplifier on the seabed makes the light stronger again." The 70 km are "typical" in the report of 2009 [icpc-unep-2009-text], the 100 km come from a patent of 2021 [hengtong-wo2021003805].

## Light as carrier

**Wavelengths.** C band 1530 to 1565 nm, L band 1565 to 1625 nm [itu-gsup39-2025]. The eye sees 380 to 700 nm [nasa-visible-light]. The Pacific Light cable was designed for **both** bands [pldc-home], so "in the C band" would be wrong for it.

**Signals.** Early systems switched the light on and off. Long cables today mostly change the phase of a continuous light wave, in two polarizations, and the receiver compares it with a laser of its own. This is called coherent transmission. The text for it: [itu-gsup39-2025], [rp-fiber-communications]. We do not know which format a given cable uses.

**One symbol is very short.** At 100 Gbit/s with the format DP-QPSK, one symbol fills about 8 mm of fiber (our calculation, without error correction). 12,000 km hold about 1.5 billion of them at once. A single pulse that crosses the ocean is therefore a marker, not the signal.

**Why zigzag is wrong here.** In a single-mode fiber "only one mode (the fundamental one) will propagate" [itu-optical-manual-2009]. Its light is strongest on the axis, fades outward, and reaches a little into the cladding [rp-single-mode]. Rays with reflections are a picture for thick multimode fibers.

| Fair | Misleading |
|---|---|
| A soft band of light on the axis, about a tenth of the glass wide | Rays that bounce from wall to wall |
| A calm modulation moving along the axis. Panel: "The moving marks show the signal. Real signals are invisible and far shorter." | Bright flashes shown as the real ones and zeros |
| Blue, with a note that it is a color of the illustration | Blue as the color of the light |
| Several muted colors on top of each other in the same core, all at the same speed | Separate lanes, or more speed with more channels |
| A pair: one fiber out, one back | Both directions in the fiber, as if this were normal |

## Capacity

| Step | Value | Basis |
|---|---|---|
| One channel | 100 Gbit/s | plan of the operator [pldc-home] |
| One fiber pair | 240 channels, 24 Tbit/s | the same; "a minimum of 24" in the license [fcc-da-22-141] |
| Several pairs | capacities add up | each pair has its own two fibers |

24 Tbit/s is a design capacity, not traffic and not a measurement. Six pairs would make 144 Tbit/s, but only two of the six are licensed to run. Do not show 144. Details: `data/raw/ocean/pacific-light.json`.

## Sentences of the specification

| Section | Sentence | Verdict |
|---|---|---|
| 8.3.1 | "Inside these fibers, information travels as light." | Keep. Panel: infrared, invisible |
| 8.3.2 | "Light travels through optical fiber at nearly 200,000 kilometers per second." | **Change** to "at **about** 200,000 kilometers per second" |
| 8.3.4 | "Across 12,000 kilometers of fiber, light needs about 60 milliseconds each way." | Keep. "Take 12,000 kilometers of fiber as an example. Light crosses it in about 60 milliseconds." is also right and makes the example clearer |
| 8.3.5 | "But how much data can travel through a cable at once?" | Keep. "Each second" is more exact than "at once", because the next figure is a rate |
| 8.3.5 | "Multiple signals can travel through the same fiber at the same time." | Keep. More telling: "Many signals, each with its own wavelength, travel through the same fiber at the same time." |
| 8.3.5 | "24 Tbps per fiber pair" | Keep as "design capacity", "at least". Never for the whole cable |

## What must not be said or drawn

- That the light is blue or visible.
- That 60 ms is a measured delay, a ping or the time of a web page.
- That 12,000 km is the length of a certain cable.
- That more channels make the light faster.
- That data travels at the speed of light in a vacuum.
- That the fiber of the data sheet lies in the Pacific Light cable. Its type is not published.

## Open questions

- Diameter of the glass core. Makers publish the width of the light instead.
- Type of fiber and format of the signals in the Pacific Light cable today.
- Spacing of its amplifiers.

## How we searched

No web search was used for this topic: the shared budget was used up. We opened ITU-T G.654, G.972, G.978, Supplements 39 and 41, the ITU manual of 2009, data sheets of Lightera, refractiveindex.info, NASA, RP Photonics and the page of the operator directly. corning.com refused automated requests. ITU-T G.Sup39 and G.654 are free to read but may not be redistributed, so no copy is kept.
