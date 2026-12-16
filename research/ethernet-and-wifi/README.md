# Ethernet and Wi-Fi in the home

Checked on 2026-12-16. Values are in `data/raw/connectivity/home.json`, source records in `data/sources/connectivity-home.json`. See also [How a home in Taiwan is connected](../residential-connectivity/README.md).

## Wording

| Term | Recommended text | Source |
|---|---|---|
| Ethernet | Ethernet is the common standard for wired networks in homes and offices. Here it is the cable between the computer and the router. | IEEE 802.3-2022, scope [ieee-802-3] |
| Wi-Fi | Wi-Fi is a radio connection over a short distance, within a home or a building. It follows the standard IEEE 802.11. | IEEE 802.11-2024, scope [ieee-802-11] |
| Router | A router joins networks and passes data on from one to the other. The box at home usually also contains a small switch for cables and a Wi-Fi access point. | RFC 1812, section 2.2.3 [rfc-1812]; data sheets below |
| Wi-Fi and Internet access | Wi-Fi only reaches the router. A laptop can be connected to Wi-Fi and still have no Internet access. | Microsoft's help page describes this state [microsoft-wifi-help] |

The three lines of the story are correct as they stand:

- "A desktop computer can connect through an Ethernet cable."
- "A laptop can reach the same router over Wi-Fi."
- "Both can share the same connection to the Internet."

"Ethernet" names the standard, not the cable. As a label on the cable it is common usage and fine.

## Plug and jack (8P8C, "RJ45")

From the drawings in 47 CFR 68.500, which are in the public domain [fcc-68-500]. The current standard, IEC 60603-7, must be bought and was not opened. All in mm.

| Part | Plug | Jack |
|---|---|---|
| Width | 11.684 (reference) | 11.9126 (reference) |
| Height without latch | 6.604 front, 8.001 rear at most | 6.8326 (reference) |
| Latch, wide part | 6.096 ± 0.0762 | 6.2992 ± 0.0762 |
| Latch, narrow part | 3.2512 ± 0.127 | 4.064 ± 0.127 |
| Length | 23.114 at most; a real Cat 6 plug has 21.46 [molex-44915] | |
| Contact pitch | 1.02 [molex-44915] | |

- The plug has eight gold contacts on the side opposite the latch.
- A bare plug is clear polycarbonate [molex-44915]. Patch cables have a moulded sleeve over the rear, about 13 × 16 with its latch guard [startech-n6patch3].
- The latch decides the orientation. A plug drawn with the latch on the wrong side for its jack would not go in.

## Cable

| | Value | Source |
|---|---|---|
| Diameter, Cat 6 patch cable | 6.0 mm | [tripplite-n201] |
| Diameter, Cat 6 installation cable | 5.69 mm | [belden-2412] |
| Minimum bend radius at rest | 25 mm, about four diameters | [belden-2412] |
| Minimum bend radius while pulling | 57.2 mm | [belden-2412] |

The bend radius is for installation cable. I found none for a patch cable; 25 mm is safe for the scene.

## Routers on sale in Taiwan and elsewhere

| | Width × depth × height, mm | Ethernet ports | Antennas | Source |
|---|---|---|---|---|
| A | 260.2 × 135.0 × 38.6 | 1 WAN, 4 LAN | Four fixed. 141.2 on a sister model | [tplink-archer-ax55], [tplink-archer-ax23] |
| B | 230 × 134 × 56 | 1 WAN, 4 LAN | Four external, 210 high with antennas up (our reading) | [asus-rt-ax55] |
| C | 192 × 126.3 × 47.5 | 1 WAN, 3 LAN | Four external | [asus-rt-ax52] |

Order of the parts at the rear of the sister model of A: Reset, WPS/Wi-Fi button, four LAN, one WAN, power switch, power socket [tplink-archer-ax23].

The access points that Chunghwa Telecom supplies look different: an upright disc or rounded square on a foot, no visible antennas, one blue WAN/LAN and one yellow LAN port [cht-wx3400-manual, cht-wg620443-manual]. Their size is not published in the manuals.

**Suggestion:** a generic body of 230 × 135 × 40 with four antennas, one blue WAN port and four yellow LAN ports. Both forms are plausible in Taiwan.

## What must not be said

- That Wi-Fi is a kind of Internet connection, or that its waves carry data to the provider.
- That Wi-Fi waves leave the laptop as a beam. They spread in all directions. Drawing only a section is a simplification.
- That Ethernet is always copper. IEEE 802.3 also covers fibre and backplanes.

## Not found

IEC 60603-7 (paid), a bend radius for patch cables, the sizes of the access points that operators supply.
