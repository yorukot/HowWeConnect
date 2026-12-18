# What the traffic is made of: content, categories, applications

Checked on 2026-12-16. Main source: Sandvine, *The Global Internet Phenomena Report*, March 2024. I read Tables 2 to 7 on the page images and compared them with the PDF's text layer. "p." is the printed page number.

## Result

**Use the 2024 report for all three distributions. No newer openly published report has the same tables.** The spec's reference values match the printed percentages, but two problems affect how they can be used:

1. **Tables 6 and 7 (applications) are not shares of all downloads.** The report does not say what they are shares of. Calculate the shares from the printed volumes instead.
2. **The report contradicts itself on mobile content.** Table 5 gives live streaming 7% and file delivery 11%. The appendix gives live streaming 11% and file delivery 7%.

| Distribution | Use | 100% is |
|---|---|---|
| Mobile, by content | Table 5, printed shares | All mobile downstream traffic in the sample |
| Mobile, by application | Table 7, volumes ÷ 1,575 MB (our calculation) | The same |
| Fixed, by application | Table 6, volumes ÷ 14.5 GB (our calculation) | All fixed downstream traffic in the sample |

With these, "100 GB of mobile downloads" means the same thing when the scene changes from content to applications, and mobile and fixed are compared on the same kind of base.

## Application shares

| Mobile | Printed | Volume | Of all downloads | Fixed | Printed | Volume | Of all downloads |
|---|---|---|---|---|---|---|---|
| YouTube | 21% | 233 MB | 14.8% | YouTube | 16% | 1.9 GB | 13% (12.7-13.5) |
| Facebook | 18% | 199 MB | 12.6% | Netflix | 12% | 1.4 GB | 10% (9.3-10.0) |
| TikTok | 15% | 175 MB | 11.1% | Facebook | 9% | 1.0 GB | 7% (6.5-7.3) |
| Instagram | 7% | 82 MB | 5.2% | TikTok | 7% | 859 MB | 5.9% |
| Snapchat | 7% | 76 MB | 4.8% | Operator Content | 7% | 850 MB | 5.9% |
| Netflix | 6% | 73 MB | 4.6% | Amazon Prime | 6% | 722 MB | 5.0% |
| Disney+ | 2% | 25 MB | 1.6% | Disney+ | 5% | 610 MB | 4.2% |
| WhatsApp | 2% | 24 MB | 1.5% | Xbox Live | 5% | 573 MB | 4.0% |
| Telegram | 1% | 15 MB | 1.0% | Instagram | 3% | 370 MB | 2.6% |
| X (Twitter) | 1% | 14 MB | 0.9% | Snapchat | 2% | 231 MB | 1.6% |
| Top ten | 80% | 916 MB | 58.1% | Top ten | 72% | 8.5 GB | 58.7% |
| All others | not printed | | 41.9% | All others | not printed | | 41.3% |

Volumes are per subscriber per day. The ranges come from rounding in the three values printed in GB; the others move by 0.1 point or less. The mobile base is the sum of Table 3, because its printed total (1.6 GB) is too coarse.

**Why the printed percentages cannot be shares of all downloads:**

- **Volumes.** 233 MB is 21% of about 1,110 MB, not of 1,575 MB. All ten mobile rows fit one base of 1,126 to 1,139 MB (72% of the total). All ten fixed rows fit a base of 11.4 to 12.4 GB (79 to 85%).
- **Categories.** The five mobile apps that Table 10 files under Social Media would reach 48%, but Table 3 gives the whole category 35%. Their volumes fit: 546 of 558 MB. The same happens on fixed networks: 21% against 18%, and 2.46 of 2.6 GB.
- **Brands.** Table 1 gives TikTok 12% of mobile daily volume and Netflix 9% of fixed. Tables 6 and 7 print 15% and 12%.

The report does not explain the smaller base, and I found no correction.

## What changes in the story

| Spec | Finding |
|---|---|
| "Nearly two-thirds of those downloads are streaming" | Holds: 64% by Table 5, 68% by the appendix |
| "Three apps account for more than half" (54%) | Not of all downloads: 38.5%. Supported instead: the ten largest apps carry 58% |
| Three companies, 63% | 45% from the five listed apps of Meta, Alphabet and ByteDance. Table 1 gives 54% for the brands Meta (22), Alphabet (20) and TikTok (12), with all their services and on total daily volume. These are different measures; do not mix them |
| Remaining mobile apps about 20%, fixed about 28% | 41.9% and 41.3%. The 20 and 28 are only what is left of the unexplained base |
| Netflix larger on fixed; TikTok and Facebook larger on mobile | Holds: 4.6 and 10%; 11.1 and 5.9%; 12.6 and 7% |
| YouTube 21% mobile, 16% fixed | The gap shrinks from 5 points to 1 or 2. Most of it came from the different bases |

If the printed percentages are shown anyway, say that they are shares of an app total the report does not define. Do not show them as parts of the same 100 GB.

## Arithmetic and denominators

| Table | Shares add up to | Volumes add up to | Denominator | Evidence |
|---|---|---|---|---|
| 2, categories, fixed | 100.13 | 14.59 GB | All downstream | Printed total 14.5 GB; "the total volume across all applications is 14.5 GB per day" (p. 10) |
| 3, categories, mobile | 99.19 | 1,575 MB | All downstream | Printed total 1.6 GB; Social Media is 35% of "Mobile networks' downstream traffic" (p. 4) |
| 4, content, fixed | 100.11 | 14.60 GB | All downstream | "54% of total downstream volume" (p. 4) |
| 5, content, mobile | 100 | 1,574 MB | All downstream | No sentence says so. The volumes match Table 3 |
| 6, apps, fixed | 72 | 8.5 GB | Not stated | None |
| 7, apps, mobile | 80 | 916 MB | Not stated | None |

Every share in Tables 2 to 5 agrees with its volume within rounding. No table prints a percentage total or a footnote. I took 1 GB as 1,000 MB; the report does not define its units.

Sandvine says it classifies "more than 95%" of traffic (p. 5). It does not say where the rest goes; "Other Apps" (5 to 6%) and "Other" content (10%) are not explained.

## Table 5 against the appendix

Both list the same numbers in the same order. Rows 2 to 6 have different labels:

| Volume | Share | Table 5 (p. 11) | Appendix (p. 25) |
|---|---|---|---|
| 173 MB | 11% | File Delivery | Live Streaming |
| 107 MB | 7% | Live Streaming | File Delivery |
| 75 MB | 5% | Game Play | Browsing |
| 73 MB | 5% | Video Call | Game Play |
| 38 MB | 2% | Browsing | Video Call |

I recommend Table 5. The appendix labels follow exactly the order of the fixed table (Table 4), which suggests that its label column was copied. This is an inference, not proof: other checks inside the report point both ways. On-demand streaming (57%), messaging, voice calls and "Other" are the same in both. The information panel should mention the conflict. The other five tables are identical in the appendix.

## Definitions

The report names 14 app categories and 11 content categories but defines neither list.

- **App category** sorts whole applications. Examples given: Video is Netflix, YouTube and Amazon Prime; Television is Discovery Plus, Fox, HBO Max and Sky; Operator Content is BT Sport, AT&T DirecTV, Verizon FiOS, Movistar+ and Comcast Xfinity TV (p. 5); Communication includes video and photos embedded in Messenger, Snapchat and Instagram (p. 12).
- **Content category** sorts what an application carries: "Livestream", "On-Demand", "Video", "Video Call" and so on (p. 5). On-demand and live streaming, file delivery and browsing have no definition. Examples: most Xbox Live traffic is file delivery, not game play (p. 16), and phone backups and software updates are mentioned with file sharing and delivery (p. 4).
- **Short videos** in social apps count as streaming content. On mobile, on-demand streaming (900 MB) is larger than the Video category (493 MB), "due primarily to Social Media apps" (p. 10).
- **Operator Content** is a group of operators' own TV services. It is not one app and has no single owner.
- **WhatsApp and Telegram** are Social Media on p. 10 but Communication in Tables 8 to 10.

**There is no mapping from content to applications.** Tables 18 and 19 (p. 16) break down only WhatsApp, X, Xbox Live and Steam on fixed networks, and WhatsApp, X and Snapchat on mobile. They use volume per user of the app, so they cannot be combined with Tables 5 and 7. Return the drives to neutral between the two views.

## Other reports

| Report | Openly readable | What is missing | Decision |
|---|---|---|---|
| AppLogic 2025 | Yes | No shares by application, app category or content category; no total per subscriber; no downstream and upstream split. Gives volume per user and share of subscribers, plus a brand chart without printed values | Rejected. Its volumes are also far from the 2024 edition: YouTube mobile 89 MB per user, against 334 MB |
| AppLogic 2026 | No, registration form | Not read. The download page gives only AI traffic growth (90% fixed, 80% mobile) and lists AI, uplink, satellite and encryption as subjects. Whether it has the tables is unknown | Rejected for now. I did not fill in the form or look for a way around it |
| Sandvine 2023 | Yes | Data from the first half of 2022 and older categories. No content categories; no tables for fixed networks alone found | Rejected. Kept as context: YouTube 17.17%, TikTok 14.30% of mobile downstream |

Read but not used: an AppLogic manager's column in Via Satellite (2026-07-01), which names top apps without shares; CSI Magazine (2024-04-12) and Mobile Time (2024-04-11), news items that repeat the 2024 report and do not settle the Table 5 conflict.

## What could mislead readers

- **Period.** The data are for 2023 (table headings; no months), not 2026 and not 2024. Do not combine them with the 9.2 ZB figure.
- **Sample.** "Dozens" of Sandvine customers with "tens of millions" of subscribers. The vendor calls it representative but names no countries, operators or weights.
- **Subscribers.** A fixed subscriber is a household, including phones on its Wi-Fi. "Mobile" means traffic over cellular networks, not traffic of phones.
- **Precision.** Most shares are whole percent. Machine to Machine and AR/VR print 0.00% on mobile but carry 68 KB and 1 KB, so they are not zero.
- **Absent apps.** An app outside a top ten is not reported. It is not zero.
- **Tables 8 to 10** give volume per user of an app. Multiplied by the share of users, they do not give the volumes of Tables 6 and 7 (YouTube mobile: 23% of 334 MB is 77 MB, not 233 MB). The report does not explain this, so the volumes carry some doubt too. They are still the only app figures that agree with the category totals.
- **Text slips.** P. 10 gives mobile Video as 35% (the table says 31%) and refers to a page 28 that does not exist.

## Data files at Git revision `81f87c5`

Raw tables: `data/raw/traffic-mix/` (`sandvine-gipr-2024`, `applogic-gipr-2025`, `sandvine-gipr-2023`). Source records: `data/sources/traffic-mix.json`.

- **Extra fields:** `pdfPage`; `perSubscriberPrinted` (the value as printed); `printedVolumeTotal`; and, for 2025, `usersPercent`, `userVolumePrinted` and the yearly changes.
- **Extra table:** `content-mobile-downstream-appendix` is evidence, not for display. Tables with dimension `brand` hold Table 1.
- **New ids:** `machine-to-machine`, `ar-vr`, `apple`, and those of the app categories. `gaming` is the report's "Game Play".
- **Source id:** `sandvine-gipr-2024` already exists in `internet-traffic.json`, and `build_facts.py` refuses duplicates. The record here is called `sandvine-gipr-2024-traffic-mix`.

## Licence

All three PDFs say "All rights reserved. Any unauthorized reproduction prohibited." Cite the figures with the report, year, table and page. Do not store the PDFs or copy their charts and table designs. Numbers alone are generally not protected by copyright. This is our reading, not legal advice.

## Retrieval

The PDFs are not stored in the repository. They are linked from https://www.applogicnetworks.com/phenomena and need no form. Download with `curl -L -o <file> <url>` and compare with `sha256sum`.

- **2024:** https://www.sandvine.com/hubfs/Sandvine_Redesign_2019/Downloads/2024/GIPR/GIPR%202024.pdf (2,064,161 bytes, created 2024-04-10)
  `57008c67ab6df118664d41df024fa90b25c4678a4f33a125b18348490ddedcf3`
- **2025:** https://www.sandvine.com/hubfs/AppLogic_Networks/Collateral/Global%20Internet%20Phenomena%20Reports/GIPR%202025.pdf (11,647,191 bytes, created 2025-02-24)
  `229930fcfc4f59cd6b8c1d9f115340ad856e1db340995ffbd608abab96cd52e7`
- **2023:** https://www.sandvine.com/hubfs/Sandvine_Redesign_2019/Downloads/2023/reports/Sandvine%20GIPR%202023.pdf (9,894,503 bytes, created 2023-01-19)
  `88ac7ebda8769a43d0b7362d8b6bb1b91f0cdbeebc5233b157d1e2ceaae89346`

Search queries, all on 2026-12-16:

- AppLogic Networks 2026 Global Internet Phenomena Report top applications downstream volume fixed mobile percent YouTube Netflix
- "2026 Global Internet Phenomena Report" AppLogic press release on-demand streaming share of traffic mobile content categories
- AppLogic Networks GIPR 2026 report AI traffic growth 90% fixed 80% mobile satellite uplink findings top apps share of traffic
- Sandvine Global Internet Phenomena Report 2024 mobile downstream "File Delivery" "Live Streaming" 11% 7% 173 MB 107 MB On-Demand Streaming 57%
- Sandvine 2024 Global Internet Phenomena Report top apps mobile YouTube 21% Facebook 18% TikTok 15% denominator "downstream" discrepancy per subscriber 233 MB

## Not checked

- Earlier versions of the 2024 PDF. The cover says March, the file is from 10 April, and the Internet Archive was offline. An older copy might settle the Table 5 conflict.
- The 2026 report. Asking the publisher about Tables 5 to 7, or registering for the 2026 report, is a decision for the site's owner.
- The upstream and regional tables of the 2024 report (pp. 15 and 19 to 21). They were read but not transcribed.
