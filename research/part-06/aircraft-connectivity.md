# Aircraft connectivity: from a device in the cabin to the sky

Retrieved 16 December 2026. Values and dimension sheet: `data/raw/remote/aircraft.json`. Sources: `data/sources/remote-aircraft.json` (ids in brackets). Drawing: `aircraft-architecture.svg`.

## Result

### The sentences

| Section | Proposed | Verdict |
| --- | --- | --- |
| 7.3 | It starts just like it does at home. / With Wi-Fi. | Keep. Access points in aircraft use the same Wi-Fi standards as at home [kontron-a201]. Wi-Fi joins the device to the network of the aircraft, not yet to the Internet |
| 7.5 | Above the cabin, an antenna connects the aircraft to the outside world. | Change one word: "Above the cabin, an antenna connects **this** aircraft to the outside world." Not every aircraft has one, and every aircraft has other antennas as well [airbus-a350-acap] |
| 7.6 | Some aircraft connect directly to towers on the ground. | Keep. True today in North America [gogo-q3-2026] and Europe [viasat-ean] |
| 7.6 | Much like your phone does. | Change: "Much like a phone. But these antennas point up." The ground stations are made for aircraft, with antennas tilted upwards [ecc-report-233]. Phones on board may not use the mobile network in flight, in the United States [cfr-47-22-925] |
| 7.6 | But there are no cell towers in the middle of the Pacific. | Change: "But there are no towers on the open ocean." Islands in the Pacific have cell towers, and the towers of this scene are not cell towers for phones |
| 7.7 | So we look up. | Keep |
| 8.5 | Even identical aircraft can have very different internet connections. | Change: "Even aircraft of the same type can have very different internet connections." With different equipment they are not identical. One airline lists five types under two services at once [delta-wifi] |
| 8.5 | Equipment, network capacity, and service plans all matter. | Keep. Better with the route: "Equipment, route, network capacity and service plans all matter." The same airline names gaps on some routes [delta-wifi] |
| 7.4 | Device, access point, onboard network equipment, satellite modem, antenna | Confirmed by a maker's system diagram [viasat-gat-5520]. Add a power and control unit beside the antenna |

### The architecture in words

See `aircraft-architecture.svg`.

1. A phone or laptop talks by Wi-Fi to an access point above the ceiling panels.
2. An Ethernet cable runs from the access point behind the side wall to a server in a rack below the floor. The server runs the network of the cabin.
3. A short Ethernet cable joins the server to the satellite modem in the same rack. The modem also receives position and attitude from the navigation system.
4. Two coaxial cables, one to send and one to receive, run up behind the side wall to the crown and through sealed plugs in the skin.
5. The antenna stands on an adapter plate on seven lugs, below a radome. A unit in the crown beside it supplies power and control.

### What to model

Full sheet with every part, place and movement: `model` in `aircraft.json`.

| Part | Size in mm | Mass | Source |
| --- | --- | --- | --- |
| Access point | 254 x 203 x 74 | 2.0 kg | [kontron-a201] |
| Server | 124 x 194 x 322 | 5.6 kg | [kontron-4608] |
| Modem | 124 x 194 x 322 (standard box 4 MCU) | 7.3 kg | [viasat-gat-5520], [kontron-4608] |
| Antenna power and control unit | 457 x 229 x 140 | 7.7 kg | [thinkom-ku3030] |
| Steered antenna | 947 swept diameter, 218 high | 34 kg | [viasat-gat-5520] |
| Its panel | 860 x 165 x 60 | | our decision, within 762 to 914 x 152 to 203 [satcom-guru-aperture] |
| Its range | azimuth without end, elevation -10 to +90 degrees | | [astronics-f310] |
| Adapter plate | 2190 x 1040 x 81 | 13.6 kg at most | published 2189 x 1001 x 81 [astronics-aeroshield]; width ours |
| Radome | 2440 x 1120 x 391 | 25.4 kg at most | published 2441 x 1031 x 391 [astronics-aeroshield]; width ours |
| Electronically steered panel | 762 x 625 x 53 | 20.4 kg | [hughes-fdx], made for business aircraft |
| Belly antenna, two of them | 383 x 115 x 198 | 2.7 kg | [gogo-l5], made for business aircraft |

## Evidence

### In the cabin and below the floor

The diagram in [viasat-gat-5520] shows wireless access points, an application server, a satellite modem, an antenna power supply and the antenna below a radome. A pressure bulkhead separates inside and outside. Navigation data go into the modem.

[kontron-a201] is a cabin access point for Wi-Fi 6 with seven antennas in the housing, built to ARINC 628. Its sister model takes up to 512 devices. No opened source says how many a wide-body has.

Server and modem have the standard form ARINC 600 4 MCU. One product joins both in one box [kontron-4780]. The modem is "typically located far from the antenna penetrations (such as in an E-Bay)" [satcom-guru-lugs]. One wide-body type has a second electronics bay behind the main landing gear, below about the third doors [ntsb-air-14-01]. The source does not say that Wi-Fi equipment stands there. We put our rack there so that the whole path fits into one open stretch of the fuselage.

### On top of the fuselage

ARINC 791 and ARINC 792 are the installation standards. They are sold, and we did not buy them. We read descriptions by a member of the committee [satcom-guru-792], [satcom-guru-lugs], [satcom-guru-848]:

- Lugs belong to the aircraft, fittings to the plate. All carry the pull upwards. Only two carry forces along the aircraft and two across it. The others slide.
- The bolts are 3/8 inch in ARINC 791 and 1/2 inch in ARINC 792.
- Four passages through the skin: send, receive, power, control.
- Where a separate radio unit exists, it stands within one metre of the passages.

The places of the seven lugs are measured by us in a drawing without scale, good to about 5 percent.

A **steered antenna** turns about a vertical axis and tilts about a horizontal one. A rotary joint and a slip ring carry radio signals and power to the moving part, so that it can turn without end [us-8760354]. One older antenna moved at up to 40 degrees per second in azimuth and 25 in elevation; a motion sensor on the base corrected errors of the navigation system [fcc-da-11-1480].

The **radome** seals, diverts lightning, takes impacts, sheds ice and lowers drag [satcom-guru-848]. It is a laminate of glass or quartz fibre with a honeycomb or foam core, and its seal cures for several hours after refitting [us-8760354]. A rule demands that current from lightning can be led away [cfr-14-25-581]. It does not prescribe strips. Number and form of the strips in our model are our decision. An airworthiness directive shows what hangs on these parts: cracked fittings could have let a radome and antenna come off and damage the tail [faa-ad-2021-17-08].

**Place.** In the drawing of one wide-body the optional Ku/Ka antenna stands at 69.7 percent of the length from the nose [airbus-a350-acap]. `src/lib/remote/layout/aircraft.json` has it at 57 percent. Both are possible, but only the first is documented for one type.

An **electronically steered antenna** has no moving parts. Many small elements change the direction in which their waves add up. Sizes: 762 x 625 x 53 mm on business aircraft [hughes-fdx]; "less than three inches tall" for airliners [ses-esa]. From half a wavelength at 12 GHz follow about 3,000 elements on the first one (our calculation). A lying panel shows less of its area to a low satellite: 71 percent at 45 degrees, 34 at 20, 17 at 10 (our calculation, sine of the elevation). Antennas with two axes work alike in all directions [satcom-guru-aperture].

There is a **third kind**: flat round antennas whose plates turn by motors [thinkom-ku3030], [thinkom-ifc]. One of them is offered for satellites in low, medium, geostationary and highly elliptical orbits [thinkom-ka2517]. So "flat" is not "electronic", and "moving" is not "geostationary only". One installation can also hold two electronic antennas for two networks [hughes-dual-esa].

### Towers for aircraft

| Item | Value | Kind |
| --- | --- | --- |
| Cell radius | 70 to 150 km, typical 90 | planning assumption for Europe, 2015 [ecc-report-233] |
| Antennas on the ground | 25 to 50 m high, three sectors, tilted 10 degrees upwards | planning assumption [ecc-report-233] |
| Test flight in Germany, 2012 | two sites about 100 km apart, 30 handovers between sectors, 110 km at most | measured [ecc-report-214] |
| Canada | 480 km for one station and an aircraft at 13,700 m | expectation [ecc-report-214] |
| Frequencies, United States | 849-851 and 894-896 MHz | rule [cfr-47-22g] |
| Frequencies, Europe | 1980-2010 and 2170-2200 MHz | [ecc-report-233] |
| Antennas on the aircraft | two below the fuselage | test aircraft [ecc-report-214]; business aircraft [gogo-l5] |
| Limit by the horizon, aircraft at 10,668 m, mast of 50 m | 394 km, or 455 km with usual refraction | calculated by us |

State in late 2026:

- **North America:** 5,399 business aircraft used the network on 30 September 2026, 6,529 a year before; 94 of them used the newer network [gogo-q3-2026]. Offered for the contiguous United States and parts of Canada and Alaska [gogo-atg]. Airliners are not in these numbers.
- **Europe:** a ground network combined with a satellite, offered on the provider's pages for "over 300 aircraft" [viasat-ean].
- **Asia:** plans and licences for Kazakhstan and India, no proof of service [skyfive-kazakhstan].

For the scene we space the towers 150 km apart and let each of them reach 90 km. The published range is 70 to 150 km, with 90 km as its typical value [ecc-report-233]. The picture draws a circle around each tower, so it shows the typical value and not the upper end. With it the circles overlap and the last one ends over the sea.

### What passengers may expect

- Cabin Wi-Fi and Internet access are different things. The server can offer films without any link to the ground.
- Service depends on route, rules and phase of flight. One airline names gaps over Alaska on some trans-Pacific flights, two countries without service and five places where use is not allowed below 10,000 feet [delta-wifi].
- Advertised rates are highest values and fall when many use the network [starlink-aviation].
- Use of mobile phones on cellular networks in flight is prohibited in the United States [cfr-47-22-925]. Operators should tell passengers to use airplane mode [faa-ac-91-21-1d].

### Over the Pacific

Far from land only satellites can serve an aircraft. The horizon limits a tower to about 400 km. Both geostationary and low satellites are used [ses-esa], [hughes-dual-esa]. Plans may cover land and coasts only, or oceans too [starlink-aviation]. So an antenna on the roof does not prove service on this route.

## What varies

- One box or two for server and modem; radio unit in the crown or on the antenna.
- One, two or more antennas, and their place on the crown.
- Steered, flat with turning plates, or electronic.
- With or without a common adapter plate.
- Satellite, towers, both, or no connection.

## What we simplify

- One access point of several. Six in the model: our decision.
- No spare units, switches, filters, circuit breakers or antennas of the crew.
- Amplifiers sit on the moving panel, so there is no radio unit.
- Two electronic panels on a wide-body: our decision, from a product for business aircraft.
- The motion of the antenna is shown faster than in level flight, where it is far below one degree per second.

## Rejected

- Shares of airliners by kind of antenna: no opened source gives them, and the search for them was refused. Give none.
- Sizes of one widely used electronic antenna (found only in a search summary, the page gave 404).
- Length of 2.8 m in [thinkom-ka2517]: 88 inches are 2.24 m. The sheet contradicts itself.
- 300 ground stations in Europe: found in Wikipedia only. A plan of 2014 had 200 to 250 at first [ecc-report-214].
- Peak rates of any product as the rate of a passenger.

## What must not be said

- All aircraft have Internet, a satellite antenna or a link to towers.
- A phone in the cabin talks to satellites or to towers.
- Steered antennas are for geostationary satellites, electronic ones for low satellites.
- A flat antenna has no moving parts. A newer antenna is faster.
- Towers reach aircraft up to a certain distance, as a general number.
- "Identical aircraft".
- Names of makers, airlines or operators in the tour.

## Open questions

1. Number of access points in a wide-body. No search on it could be performed, so a source may exist.
2. Length and width of an electronic antenna on an airliner.
3. Size of the belly antennas of airliners. Ours come from business aircraft.
4. Today's number of ground stations in Europe, and how many airliners still use them.
5. Number and form of lightning strips on such a radome.
6. The radome is 1.03 m wide in the aircraft layout and 1.12 m in our sheet. With 1.03 m our antenna has about 8 mm of room at its ends, with 1.12 m about 45 mm. One width should be used in both packages.
7. The layout has one opening in the skin on the centre line. ARINC 791 has separate places right and left.

## Search queries

Performed on 16 December 2026:

- ARINC 791 KANDU KRFU modman outside antenna equipment dimensions adapter plate lugs radome installation Ku-band aircraft wide-body
- Kontron Cab-n-Connect A200 cabin wireless access point 802.11ac dimensions weight datasheet ARINC 628 aircraft
- ECC Report broadband direct air-to-ground communications DA2GC inter-site distance base station antenna uptilt cell radius aircraft antenna belly 1900-1920 MHz 5855 MHz
- Gogo third quarter 2026 results 5G air-to-ground network launch LTE network cutover C-1 classic ATG aircraft online
- airliner satcom radome detached OR damaged in flight investigation report antenna fairing fuselage crown adapter plate installation AAIB OR NTSB OR BEA OR EASA
- Starlink aero terminal specification sheet dimensions "Aero Terminal" inches lb field of view power supply mass aircraft phased array
- Gogo Galileo HDX FDX antenna size inches weight "HDX" "FDX" Hughes ESA dimensions height specification business aviation
- SES Intelsat electronically steered array antenna commercial aircraft "inches" tall pounds Stellar Blu ESA terminal 70 inches long radome multi-orbit

About 25 more were refused because the shared search budget was used up. Not searched for that reason: number of access points per wide-body, share of the airline fleet with Internet, state of the European ground network in 2026. The other sources were reached by links on makers' and authorities' pages.

These sites refused automatic requests and were not used: manualslib.com, standards.globalspec.com, ir.gogoair.com, fcc.report, sec.gov, baesystems.com, runwaygirlnetwork.com, transportation.gov, the interface of Wikimedia Commons, and the sites of JAL, EVA Air, China Airlines and Lufthansa.
