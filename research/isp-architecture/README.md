# From the street into the provider's equipment room

Checked on 2026-12-16. Dimensions in millimetres: `data/raw/connectivity/networks.json`. Source records, named in [brackets]: `data/sources/connectivity-networks.json`. The way from the street into the flat: [Fibre access](../fiber-access/README.md).

## Result

Order of the equipment along the blue signal:

1. Fibres from many homes meet at **optical splitters** outside, in buildings or in the street.
2. One shared fibre per group runs to the provider's building.
3. **Optical distribution frame**: the outside cables end here. Short yellow patch cords go on to the equipment.
4. **Optical line terminal**: ends the shared fibres of the access network.
5. **Aggregation** switches or routers collect many line terminals.
6. **Core routers** link the sites of the provider. **Border routers** link it to other networks.
7. Back through an optical distribution frame into an outgoing cable.

The distribution frame must come **before** the line terminal. The equipment room in the story is representative: no source describes a real one in Taiwan.

## Fixed access

- The part between home and provider needs no electricity: it is "a tree of optical fibres", with splitters [itu-t-g984-1-networks].
- GPON, the standard of 2008: up to 64 subscribers on one fibre are realistic, the protocol allows for 128. Distance up to 10 or 20 km [itu-t-g984-1-networks]. How Taiwanese providers split is not published in the sources opened.
- A large line terminal has 272 ports of this kind [huawei-ma5800]. One port stands for one shared fibre, not for one home.
- Chunghwa Telecom describes its Internet backbone as an inner core with 14 and an outer core with 36 sets of routers, at 23 points of presence (end of 2025) [cht-20f-2025].

The words aggregation, core and border are common usage. The sources use other names for the same layers, such as outer and inner core, or regional access point and main node [twaren-architecture].

## Fixed and mobile

| | Fixed | Mobile |
|---|---|---|
| Last part | Fibre, shared through splitters | Radio to a base station |
| From there | Shared fibre to the line terminal | A transport link of the operator, often fibre |
| Where it ends | Line terminal in an exchange | Baseband unit at the site, or in a central building |

They can share ducts, cables, buildings and the transport network if one company runs both, but this is not a rule. Chunghwa Telecom runs both, and places some baseband units of its base stations together in a central office: "the BBUs are aggregated into a centralized office" [cht-20f-2025]. Other companies have separate networks. So draw **two routes** that stay apart up to the provider's building, and do not label them as one owner's.

The line and the Internet service can also come from different companies. 85.2 percent of Chunghwa Telecom's broadband customers used its Internet service at the end of 2025 [cht-20f-2025]; the others used another provider on its line.

## The equipment room

| Object | Size in mm | Source |
|---|---|---|
| Telecom rack | 600 wide, 300 or 600 deep, 2,200 high | [etsi-en-300-119-2] |
| 19-inch front panel | 482.6 wide, units of 44.45 high | [wikipedia-19-inch-rack] |
| Optical distribution frame | 900 wide, 300 deep, 2,200 high, 46 units | [hubersuhner-ngr-900] |
| Line terminal, large | 493 wide, 287 deep, 486 high, 535 with ears | [huawei-ma5800] |
| Core router, half a rack | 703 high, 441 wide, 940 deep | [arista-7800r3] |
| Core router, full rack | 1,413 high, 441 wide, 940 deep | [arista-7800r3] |
| Aisle | at least 750 clear | [etsi-en-300-119-2] |
| Fibre channel overhead | 305 x 102, nominal | [panduit-fiberrunner-12x4] |
| Cable ladder overhead | 304.8 wide, rungs every 300 | [chatsworth-cable-runway] |

- Racks 300 deep are reached only from the front. They stand back to back or against a wall [etsi-en-300-119-2].
- The core router does **not** fit into an ETSI rack 300 or 600 deep. It needs a deep 19-inch cabinet, in a row of its own.
- **Raised floor: leave it out.** The standard allows cables "over a cable support structure, or under a raised floor". Without a raised floor, the cables come in at the top and the room is cooled as a whole [etsi-tr-102-489]. That shows the cables and is simpler to draw.
- Cooling: cold aisle in front, hot aisle behind for 600 deep racks. Between racks 300 deep, all aisles are cold [etsi-tr-102-489].
- Fibre channel and ladder are separate: fibre in the closed channel, copper and power cables on the ladder. This separation is our choice after product descriptions; no rule was opened.
- Yellow for single-mode patch cords is common practice. No standard was opened for it.

Chosen by us, not sourced: aisle of 1,200, room height of 3,500, heights of channel and ladder, cabinet depth of 1,200. They are marked `modelling-decision`.

## The building from outside

No text source was found. Three free photographs of Chunghwa Telecom buildings were looked at [commons-exchange-taipei], [commons-exchange-keelung], [commons-exchange-longtian]. Common features, all from observation:

- A plain concrete or tiled building of two to about seven storeys.
- Few openings for its size, or long rows of equal windows. One has upright concrete fins in front of the upper floor.
- Outdoor units of air conditioners in groups on the facade, with pipes running up the wall.
- Antennas or a lattice mast on the roof.
- A wall or fence with a gate and a yard for service vehicles. In one picture, green and blue-green cabinets stand at the kerb.
- A company sign. **Leave the sign and its colours out.**

Use these features for an invented building. Do not rebuild one of the three.

## Wording

- Guided sequence: "Your Internet service provider connects you to a much larger network." Keep.
- Panel: "An Internet service provider sells access to the Internet. It collects the connections of its customers and links them to other networks. The equipment room shown is representative. Real buildings, routes and equipment differ, and the company that owns the line can be another one than the Internet service provider."

## What must not be said

- That a provider in Taiwan uses the products named here. They are examples for size.
- That 64 homes share one fibre in this street. The number comes from a standard.
- That 17,408 homes hang on one line terminal. That is 272 times 64, a limit on paper.
- That mobile and fixed traffic always share one building, or never do.

## Open questions

- Splitting ratio, equipment and room layout of Taiwanese providers.
- Data sheets of Cisco, Juniper, Corning, CommScope and R&M: refused automated access or failed to load. No attempt was made to get round this.
- EIA-310 itself is sold and was not opened. The numbers come from Wikipedia's account of it.

## Searches

"Huawei MA5800-X17 OLT dimensions mm ..." gave the product page. "optical distribution frame ODF 2200 x 900 x 300 mm ..." was refused because the shared search budget was used up.
