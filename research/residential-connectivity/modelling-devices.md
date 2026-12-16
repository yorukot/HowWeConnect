# Modelling the devices of the flat

Built on 2026-12-16 by `scripts/assets/build_devices.py`. Places come from `src/lib/travel/layout/home.json`, cables from `src/lib/travel/layout/cables.json`. Ids in brackets are in `data/sources/connectivity-home.json`; the printed values are in `data/raw/connectivity/home.json`.

All devices are generic. No shape, name or logo of a maker or an operator was copied. The sources give sizes only.

## Dimensions

Millimetres, width × depth × height unless stated.

| Thing | Modelled | Basis |
|---|---|---|
| Computer | 100 × 308 × 275 | [lenovo-neo-50s-gen4] |
| Monitor, head | 611.9 wide, 362.5 high; picture 597.9 × 336.3 | [lenovo-thinkvision-t27i-30] |
| Keyboard | 450 × 155 | [logitech-k120] |
| Mouse | 62 × 109 × 37 | [cherry-mc-1000] |
| Laptop | 314 × 222, trackpad 115 × 64, open at 110° | between [apple-macbook-pro-14] and [lenovo-thinkpad-t14-gen5]; trackpad depth chosen |
| Phone | 71.6 × 147.6 × 7.8 | [apple-iphone-16] |
| Router | 230 × 135 × 40, without antennas | between [asus-rt-ax55], [asus-rt-ax52] and [tplink-archer-ax55] |
| Router, antennas | 120 high | **assumption** |
| Optical terminal | 196 × 130 × 35 | [zhone-2424gn] |
| RJ45 plug | 11.68 wide, 6.6 high in front, 7.8 behind, 21.46 long, contacts 1.02 apart | [fcc-68-500], [molex-44915] |
| RJ45 opening | 11.92 × 6.83, with the recess for the latch | [fcc-68-500] |
| Boot of the plug | 12.8 wide, 16 over the latch guards | [startech-n6patch3]: 13 and 16 |
| Network cables | 6.0 | [tripplite-n201] |
| Smallest bend of network cables | 35 (`ethernet`), 26 (`patch`) | at least 25, from [belden-2412] |
| Fibre lead | 2.0 × 1.6; smallest bend 43 | [ufoc-lfc]: at least 30 |
| SC/APC plug, housing | 8.9 × 7.3 | **assumption**: no open drawing; it has to pass through a coupler that is 9.6 wide [lcom-foa-017] |
| Sockets, type B (two are free, beside the desk) | flat contacts 12.7 apart, earth contact 11.9 below | [wikipedia-nema] |
| Wall plate | 120 × 70 | **assumption**: no open source found |

## Arrangement

The order is the one that a manual for customers in Taiwan shows [cht-wx3400-manual]: LAN port of the terminal → WAN port of the router → LAN port of the router → computer. The housings of the LAN ports are yellow. The WAN port is grey, although makers often choose blue: blue belongs to the signal in this project.

The number and order of the ports, the places of vents, lamps and buttons, the routes of the cables and the places of the wall plates are our own choice.

## Where things are

Metres in the neighbourhood: east, up, south. A cable begins and ends at the contacts inside the jack, 5.7 mm behind its face. The script stops if an end in `cables.json` is more than 0.2 mm away from its jack.

| Point | Position |
|---|---|
| Computer, network jack | −6.4147, 13.9440, −4.2475 |
| Router, LAN 1 | −5.4980, 13.6150, −0.3982 |
| Router, WAN | −5.4680, 13.6150, −0.3982 |
| Terminal, LAN 1 | −5.0320, 13.6155, −0.4007 |
| Terminal, optical port | −4.8760, 13.6155, −0.3990 |
| Router, middle of the rear antennas | −5.595 and −5.405, 13.677, −0.381 |
| Router, middle of the side antennas | −5.626 and −5.374, 13.677, −0.478 |
| Laptop, upper edge of the lid | −7.59, 13.99, −2.09 |
| Phone, middle of the display | −7.060, 13.778, −1.720 |

`ethernet` is 9.42 m long, `patch` 0.64 m, `fiber-flat` 10.53 m.

## Simplifications

- Cables are stiff curves that were placed by hand, not a simulation. `.work/part-04/devices/check_cables.py` measured the distances between cables and to the floor, walls, skirting, desk, sideboard and devices. It is a working file and not part of the site.
- The plug at the computer is modelled in full: contacts, conductors, latch, boot. The plugs at the router and the terminal show only what stands out of the jack.
- The colours of the conductors are near those in common use. They come from the palette and are not a wiring instruction.
- Openings in thin sheet have no thickness where this cannot be seen; a dark plate lies behind them.
- Text exists only as port names on router and terminal: LAN, WAN, USB, DC, RESET, PON, TEL and numbers.
- The pictures on monitor and laptop are plain fields. They show no real program and no words.
- The backs of monitor and laptop are plain. The indoor shots look from the south and do not show them; a visitor who turns the camera can.

## Notes for the viewer

- Three materials: `devices` (palette), `display` (glass of the phone), `clear` (bodies of the plugs; transparent).
- 19 parts. Seven have a `-low` version. Where it is missing, the part is simple enough to stay.
- `ethernet-plug` holds the plug at the computer and the first 24 cm of the cable. A mesh that crosses the whole room is stored in steps of about 0.3 mm, which is too coarse for that close-up.
- `phone-screen` has texture coordinates from 0 to 1 over the display: u to the right, v from the lower to the upper edge in Blender, so a texture in glTF needs `flipY = false`.
- The shade in the vertex colours was baked without the south wall, because that wall is gone when the devices are seen.
