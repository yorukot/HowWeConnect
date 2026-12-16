# Capacity of the connection and how it is shared

Checked on 2026-12-16. Values: `data/raw/remote/bandwidth.json`. Sources, named in [brackets]: `data/sources/remote-satellites.json`.

## Result

- **200 Mbps for one aircraft is plausible.** It lies between what single devices reached in aircraft (median 152 Mbps for the best provider [ookla-inflight-2025q1]) and the highest claim of an airline (up to 500 Mbps [qatar-press-2026-08]). One operator states 100 to 250 Mbps per antenna, as quoted in [asad-ullah-2025].
- For a geostationary service 200 Mbps is above what we can show: 50 Mbps for one device (median). Do not tie the example to one of the two aircraft.
- The assumption in one sentence: **"We assume that every active passenger asks for data all the time and that the connection is divided equally."**
- No independent measurement of the capacity of a whole aircraft was found. All tests show one device.

## Advertised

| What | Value | Source |
|---|---|---|
| One airline, low orbit, 2026 | up to 500 Mbps | [qatar-press-2026-08] |
| One antenna in low orbit | 100 to 250 Mbps download | operator, quoted in [asad-ullah-2025] |
| Ground towers in Europe, per aircraft | up to 75 Mbps | [wikipedia-ean] |
| Geostationary service of an earlier generation | up to 50 Mbps | [wikipedia-inmarsat] |

## Measured, one device

| What | Median download | Source |
|---|---:|---|
| Provider in low orbit | 152 Mbps (slowest tenth: 65 or less) | [ookla-inflight-2025q1] |
| Two providers with several orbits | 85 and 62 Mbps | same |
| Geostationary provider | 50 Mbps (slowest tenth: 13 or less) | same |
| Network of ground towers in Europe | 4 Mbps | same |
| One nearly full flight, low orbit | 65 Mbps, 86 tests | [asad-ullah-2025] |
| Fixed terminal of the same system | 188 Mbps, 60 tests | [asad-ullah-2025] |

Ookla's values are tests that passengers started themselves in the first quarter of 2025; the number of tests is not stated. On the single flight the download rose after landing, when passengers left. The authors suppose that the router on board limits each device. They did not prove it.

## Sharing and limits

- Networks share by demand, not equally: scheduling, queues and priorities change from moment to moment.
- Service plans differ. One airline sells messages only, one hour, three hours or the whole flight, and notes for the whole flight: "Video streaming not supported" [tap-wifi]. Another says that on some flights the connection "may not always be strong enough for activities like video streaming" [qantas-wifi].
- The satellite is shared too: its capacity serves many aircraft, ships and homes at once. Leave this to the panel.

## Check of the sentences

| Sentence | Verdict | Remark |
|---|---|---|
| 8.4 "Imagine an aircraft with a 200 Mbps internet connection." | Keep | "Imagine" marks it as an example |
| 8.4 "200 Mbps sounds fast." | Keep | |
| 8.4 "Until you share it with 200 passengers." | Keep | The panel names the assumption. 200 is fewer than the 278 seats of one measured aircraft [asad-ullah-2025] |
| 8.4 table 200, 20, 4, 2, 1 | Keep | Correct for equal shares. Label: "average per active passenger" |
| 8.5 "Even identical aircraft can have very different internet connections." | Keep | One airline was changing a fleet of the same type step by step in 2026 [qatar-press-2026-08] |
| 8.5 "Equipment, network capacity, and service plans all matter." | Keep | |

## What must not be said

- That aircraft have 200 Mbps, or that 1 Mbps is what a passenger gets.
- That 500 Mbps is typical, or available to each passenger.
- That the result of one device is the capacity of the aircraft.
- That low orbit is always faster, or that one kind of antenna is.
- That the share is always equal.

## Open questions

- Measured capacity of a whole aircraft.
- How many passengers are active at once. A survey by a provider (79 percent connect when they can) is quoted in [asad-ullah-2025]; it does not say at once.

## Rejected

- Pages of many other airlines and providers: address not found, text only with a browser, or automated requests refused.
- A press release that is cited in [asad-ullah-2025] for 500 Mbps: not found; a later one of the same airline was used.

## Search

See [satellite connectivity](satellite-connectivity.md): web search was not available, pages were opened directly.
