# Who owned the applications

Checked on 2026-12-16. Files at Git revision `81f87c5` include `data/raw/traffic-mix/ownership.json` (one record per application, with dated changes) and `data/sources/application-ownership.json` (49 sources).

The traffic tables are for 2023 and were published in March 2024. We therefore show the owners of 2023 and early 2024, and say what has changed since.

## Result

The mapping in the specification is correct for the measurement period. Three applications need a dated note, because visitors read this in 2026: TikTok, X and Disney+.

| Application | Owner in 2023 and early 2024 | Relationship | Changes up to December 2026 |
|---|---|---|---|
| Facebook | Meta Platforms, Inc. | Product of the parent | None found |
| Instagram | Meta Platforms, Inc. | Product of the parent, acquired in 2012 | None. The FTC lost its case in November 2025 and appealed on 2026-01-20 |
| WhatsApp | Meta Platforms, Inc. | WhatsApp LLC, a subsidiary, acquired in 2014 | None. Same case |
| YouTube | Alphabet Inc. | Service of Google LLC, a subsidiary | None found |
| TikTok | ByteDance Ltd. (Cayman Islands) | Wholly owned subsidiaries | **United States only:** a joint venture since January 2026; ByteDance keeps 19.9% |
| Snapchat | Snap Inc. | Product of the parent | None found |
| Netflix | Netflix, Inc. | Same company, no parent | None |
| Disney+ | The Walt Disney Company | Service of the company | **India only:** joint venture since 2024-11-14; Disney holds 37% |
| Telegram | Telegram Group Inc. (British Virgin Islands) | Telegram Messenger Inc., a subsidiary; private | None found |
| X | X Corp., under X Holdings Corp. | Private company | **Owner changed twice:** xAI on 2025-03-28, SpaceX on 2026-02-02 |
| Amazon Prime | Amazon.com, Inc. | Service of subsidiaries | None found |
| Xbox Live | Microsoft Corporation | Part of the gaming business | None. Spin-off reports, no announcement |
| Operator content | No single owner | Collective label | Not applicable |

## Cases that needed a decision

**TikTok.** Show ByteDance for the 2023 data. Nothing about ownership changed until January 2026:

1. 2024-04-24: a U.S. law requires ByteDance to divest or lose app stores and hosting in the United States.
2. 2025-01-17: the Supreme Court upholds the law. It takes effect on 2025-01-19, and enforcement is delayed several times.
3. 2025-09-25: Executive Order 14352 accepts a planned joint venture as a qualified divestiture.
4. January 2026: TikTok USDS Joint Venture LLC is established. Silver Lake, Oracle and MGX hold 15% each, ByteDance 19.9%, and other investors the rest. The announcement is dated 23 January; the press expected the closing on 22 January. Write "January 2026".

The joint venture operates the U.S. app. ByteDance companies still run its e-commerce, advertising and marketing, so do not write that ByteDance left the United States. We found no change outside the United States.

**X.** Twitter, Inc. was merged into X Corp. in March 2023. A court filing of 2023-04-04 confirms the merger; the exact day (15 March) comes from a press excerpt only. X Corp. still provides the service. Use the label "X Corp." for the 2023 data, never "Twitter, Inc." and not "SpaceX".

**Telegram.** The privacy policy archived on 2024-01-31 names Telegram Messenger Inc. as the provider and Telegram Group Inc. as its parent. Telegram FZ-LLC in Dubai is a group member, not the parent. The company calls Pavel Durov "founder, owner and CEO", but no public register shows his holding. Use the label "Telegram" and put the legal names in the panel.

**Disney+.** Disney+ Hotstar also belonged to Disney in 2023. The report does not say whether its label includes Hotstar. The owner is the same either way.

**Amazon Prime.** The report lists it as an on-demand streaming app, so it means Prime Video. Amazon uses "Amazon Prime" for the whole membership. Suggested label: "Prime Video", with the printed name in the panel.

**Xbox Live.** Microsoft has called the service "Xbox network" since 2021. Keep the printed name.

**Operator content.** This is the television of many network operators, such as Verizon Fios, Movistar+ and Comcast Xfinity TV. It has no owner id (`null`) and must stay out of every company sum. The report calls DIRECTV an AT&T product, but TPG already held a minority stake and has owned all of it since 2025-07-02.

## What the company sums may claim

### Rounding

Each printed share stands for a value from half a point below to just under half a point above. The errors add up with the number of values in the sum.

| Table 7, mobile | Sum | Values added | Possible range |
|---|---|---|---|
| Meta (18 + 7 + 2) | 27% | 3 | 25.5 to 28.5% |
| Alphabet (21) | 21% | 1 | 20.5 to 21.5% |
| ByteDance (15) | 15% | 1 | 14.5 to 15.5% |
| **The three together** | **63%** | 5 | **60.5 to 65.5%** |

The upper ends are not reached. The order Meta, Alphabet, ByteDance is certain within this table, because the ranges do not overlap.

The printed volumes narrow the range. The three companies' apps are 713 of at most 1,139 and at least 1,126 MB, which gives 62.4 to 63.6%. This assumes that shares and volumes have the same base, so use it as a check and do not publish it.

### The base is the larger problem

**63% is not a share of all mobile downloads.** Table 7's shares do not fit the report's own total. The same 713 MB are 45% of the 1,575 MB that Table 3 adds up to (Meta 19%, Alphabet 15%, ByteDance 11%). Rounding cannot explain this. The other two research notes reached the same result independently.

The report also prints company totals. Table 1 gives Meta 22%, Alphabet 20% and TikTok 12% of mobile daily volume: 54% together, 52.5 to 55.5% with rounding. It counts all services of each brand (for ByteDance, only TikTok is named), and still shows less than Table 7's sums. Its Alphabet total (20%) is even below YouTube alone in Table 7 (21%).

| Statement | Verdict |
|---|---|
| "Apps from just three companies account for about 63% of the traffic in this sample." | Not supported |
| "The listed apps of three companies make up about 45% of the mobile downloads in this sample." | Supported (our calculation from Tables 3 and 7) |
| "Three brands, Meta, Alphabet and TikTok, carry more than half of the mobile traffic in this sample." | Supported by Table 1 (54%) |
| "Three companies control 63% of the Internet" | Wrong |

If step 05 groups the app blocks of Table 7, use the volume-based shares. If it needs "more than half", use Table 1 as its own chart. Do not mix the two.

### Fixed networks have a different top three

In Table 6 the sums are Alphabet 16%, Meta 12% (9 + 3, range 11 to 13) and Netflix 12% (11.5 to 12.5). Meta and Netflix cannot be ranked. ByteDance has 7%. Do not reuse the sentence about Meta, Alphabet and ByteDance for fixed networks. The base of Table 6 is also smaller than all downloads.

### What the sums leave out

Table 7 lists only ten apps. Any other app has at most the volume of the tenth, 14 MB. That is not zero.

| Company | Other services not in Table 7 |
|---|---|
| Meta | Messenger, Threads |
| Alphabet | Google Play, Search, Photos, Maps, Meet, YouTube Music |
| ByteDance | CapCut, Lemon8 |
| Amazon, Microsoft | Prime Video, Amazon Music and AWS; Xbox, Teams |
| Disney | Hulu |

Messenger, Google Photos, Google Meet, Teams, Amazon Music and AWS appear in other tables of the same report. Douyin, ByteDance's app for mainland China, is a separate service; TikTok is not offered there. We did not confirm Douyin on a ByteDance page.

Suggested panel text: "Company figures add up only the apps listed in the table. They do not show a company's full traffic. Owners are those of 2023."

## Names and logos

**Typeset names need no permission and no attribution line by law, in our reading.** This is not legal advice. Using a name to refer to the product itself is allowed if it suggests no endorsement. Taiwan's Trademark Act, Article 36, says so for honest use without likely confusion. U.S. law excludes nominative fair use and commentary from dilution. EU Regulation 2017/1001, Article 14, has a similar rule, which we saw only in a search excerpt.

Microsoft asks for a trademark footnote, and Snap asks for one "when feasible". One line in the information panel covers both:

> Product and company names are trademarks of their owners and are used here only to identify them. This site is not affiliated with or endorsed by any of them.

**Do not use logos.** Ten logos under ten sets of rules would need separate permissions, and nearly all rules forbid the recolouring that the scene needs.

| Company | Public rule for logos | Rule for the name |
|---|---|---|
| [Meta](https://www.meta.com/brand/resources/) | Official files only, unaltered, not the most prominent feature. Permission for broadcast and large print | Do not translate "Instagram" or write it in other characters; same size and style as the text around "Instagram" and "WhatsApp" |
| [YouTube](https://support.google.com/youtube/contact/brand_request?hl=en), [Google](https://partnermarketinghub.withgoogle.com/brands/google/trademarks-and-terms/trademark-guidelines-for-proper-usage/) | Approval through a form, for the word mark too. A search excerpt says that the press is exempt | Exact spelling; no attribution line prescribed |
| [TikTok](https://developers.tiktok.com/doc/getting-started-design-guidelines) | Written permission (rule for developers) | None read |
| [Snap](https://www.snap.com/brand-guidelines?lang=en-US) | Official files only, unaltered | Capital S; ® and an ownership line "when feasible" |
| [Netflix](https://help.netflix.com/en/legal/media-terms-and-conditions) | Must follow the brand guidelines; unaltered | No implied endorsement |
| Disney | No public rule for editorial use found | None found |
| [Telegram](https://telegram.org/press) | Offers logos for press use | None found |
| [X](https://about.x.com/en/who-we-are/brand-toolkit) | Download means accepting the X Trademark Guidelines (not read) | None read |
| [Amazon](https://developer.amazon.com/support/legal/tuabg) | Limited licence for app developers | No rule for editorial use found |
| [Microsoft](https://www.microsoft.com/en-us/legal/intellectualproperty/trademarks) | "Can never be used without an express license" | Truthful use allowed; footnote asked for |

For the site:

- Set all names in the site's own typeface, size and weight. Do not imitate a wordmark.
- Write YouTube, TikTok (the report prints "Tik Tok"), WhatsApp, Snapchat, Disney+ and Prime Video. Keep the Latin names in every language.
- Do not give the groups brand colours. Snap lists yellow as a trademark for mobile applications.

## Decisions

1. Show owners of 2023, with the later changes in the panel.
2. Use the ultimate parent, except for X. There we use X Corp., because the owners above it changed and X Holdings Corp. means nothing to visitors.
3. `validFrom` is `null` where the start was not researched or is not public. Those relationships are confirmed for the measurement period.
4. `throughout2023` is `false` only for X Corp., which replaced Twitter, Inc. in March 2023.

## Limits of this check

- **SEC filings:** sec.gov refused our requests because we gave no contact address. We read the companies' own copies instead. One Alphabet exhibit came back through the fetch tool. The SpaceX Form S-1 was seen only in search excerpts. **Open it in a browser before quoting it.**
- **Snap:** the report for 2023 could not be read. The 2022 report and the 2026 terms support the mapping.
- **Archived copies:** the Alphabet report for 2023, the Telegram pages, the 2023 terms of X and its brand page were read in the Internet Archive.
- **"No change found"** rests on company documents from 2026 where they exist (Alphabet, Disney, Microsoft, Snap, Amazon, X) and on searches. For Meta and Netflix we rely on search results from 2026. The search limit was reached at the end, so the present owner of TNT Sports (formerly BT Sport) was not checked.
- `verifiedBy` in the source file says how each source was read.

## Rejected sources

| Source | Reason |
|---|---|
| "Who owns ..." websites on TikTok and Telegram | No primary evidence, and they contradict each other |
| Wikipedia on X Corp. and xAI | Names the acquired company differently from the Form S-1 |
| Breitbart, 2026-12-15, on TikTok's ties to China | Anonymous sources; repeats the 19.9% we have from the company |
| A document on Google Docs summarising the SpaceX Form S-1 | Unknown author |
| Press reports on an Xbox spin-off | Reports and forecasts, no announcement |
| Websites offering logo downloads | Not the trademark owners |

## Search queries

- TikTok USDS Joint Venture LLC ownership Oracle Silver Lake MGX ByteDance 19.9% closing January 2026; the same for December 2026
- ByteDance Ltd. Cayman Islands TikTok Ltd. corporate disclosure statement May 2024
- X Corp. X Holdings Corp. corporate disclosure statement Twitter, Inc. merged April 2023
- supremecourt.gov X Corp. petition for writ of certiorari 2024 corporate disclosure
- xAI acquired X March 28 2025; SpaceX S-1 X Corp. subsidiary; SpaceX Exhibit 21; xAI renamed SpaceX Super Intelligence
- Telegram Group Inc. ownership Pavel Durov 2026
- Meta, Alphabet, Amazon, Netflix, Snap, Disney and Microsoft: annual report or Form 10-K for 2023, and the latest one
- FTC v. Meta appeal 2026
- JioHotstar joint venture November 14 2024 Disney stake
- Xbox Microsoft 2026 spin off; Xbox Live renamed Xbox network 2021
- AT&T DIRECTV TPG July 2 2025; BT Sport TNT Sports 2023
- Snap Inc. 2026 acquired OR merger; Netflix Warner Bros. 2026
- Brand guidelines: YouTube, Netflix, TikTok, X, Prime Video, Disney
- Lanham Act 1125(c)(3) nominative fair use; EU trade mark regulation Article 14(1)(c)

Downloads are in `.work/part-02/ownership/`. The folder is temporary; the links above and in the source file are the lasting record.
