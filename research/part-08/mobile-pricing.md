# What can USD 10 buy?

Checked on 2026-12-17. Sources, named in [brackets]: `data/sources/part08-pricing.json`. Offers as read: `data/raw/part-08/pricing/mobile-offers.json` (every price, allowance and validity with a verbatim quote and its cached page). Program: `scripts/part-08/prepare_pricing.py`. Result: `data/processed/part-08/pricing/ten-dollars.csv`, exchange rates in `fx-h10-2026-12-11.csv`.

## Result

**USD 10 buys four weeks of mobile data in six of ten countries.** The amount runs from 1 GB to 200 GB. In Mexico it buys 25 days. In Singapore, Japan and the United States it buys no plan at all.

| Country, operator | What USD 10 buys (four weeks or more) | Price | The next step |
|---|---|---:|---|
| India, Jio | **200 GB in 90 days** (2 GB a day + 20 GB), with calls | ₹899 = USD 9.74 | – |
| Brazil, Claro* | **17 GB in 30 days** (+3 GB for YouTube only) | R$30 = USD 5.24 | – |
| Thailand, True | **10 GB in 30 days** | ฿214 = USD 6.30 | 50 GB in 30 days for USD 10.37 |
| South Africa, Vodacom | **10 GB in 30 days** (+10 GB at night only) | R149 = USD 8.54 | – |
| Taiwan, Chunghwa | **6 GB in 60 days** | NT$300 = USD 9.07 | – |
| Germany, O2 | **1 GB in 28 days** | €3.99 = USD 4.31 | 20 GB in 28 days for USD 10.78 |
| Mexico, Movistar* | **No four-week plan.** 3 GB for 25 days | MX$150 = USD 7.56 | 4 GB in 30 days for USD 10.08 |
| Singapore, Singtel | **Nothing.** The cheapest plan for every adult costs more | – | 500 GB in 30 days for USD 11.57 |
| Japan, Docomo | **Nothing.** No prepaid data; the cheapest plan costs almost twice as much | – | up to 40 GB a month for USD 19.43 |
| United States, Verizon | **Nothing** from Verizon Prepaid | – | 2 GB a month for USD 35 plus taxes |

\* Not the largest operator: the largest refused our program (see below).

What the table says:

- **The step matters more than the price per GB.** USD 10.78 buys 20 GB in Germany, USD 10 buys 1 GB. USD 11.57 buys 500 GB in Singapore, USD 10 buys nothing. Prices come in steps, so a few cents decide.
- **Cheap data and cheap plans are not the same.** Singapore's data is cheap per GB, but the smallest plan is above USD 10. Germany's smallest month is cheap, but tiny.
- **USD 10 is not the same amount of money everywhere.** In India it is close to a month of a large plan; in the United States it buys no plan. The next section of the scene, affordability, explains why.

## The rule

For each country we read the operator's own tariff pages and took, from its standard offers, the purchase that gives the most data for USD 10. Precisely (`assign_roles` in the program):

1. **Whole packages only.** A package counts more than once only if the operator lets it add up or run one after another. If the page says nothing, it counts once.
2. **Open to any adult with a prepaid SIM of the operator.** No promotion, no age group, no port-in offer, no app-only price, no second paid plan needed. These are kept, marked `restricted`.
3. **At least four weeks.** The purchase must cover 28 days or more, as in ITU's price baskets [itu-ipb-manual-2025]. Shorter buys are shown as `most-data-under-4-weeks`: 25 GB for one day in Germany, 50 GB for 20 days in Thailand.
4. **General data at full speed.** Data only for YouTube, TikTok or social apps, night-only data, bonuses and "Unlimited 5G" without stated terms are not counted.
5. **The SIM is assumed.** A new SIM, where the page prices it, is not in the budget.

If nothing fits, the country gets no amount, and `next-step` gives the cheapest four-week plan above USD 10.

This is our rule, not a standard. Other choices are reasonable, and the CSV keeps every option with its role: `headline`, `next-step`, `most-data-under-4-weeks`, `smallest-purchase`, `unlimited`, `alternative`, `restricted`.

## Exchange rate

**One source, one date: Federal Reserve H.10, noon buying rates in New York on 2026-12-11** [fed-h10-2026-12-14]. USD 10 = NT$330.60, ¥1,613.30, S$12.97, ₹923.30, ฿339.60, R174.53, €9.27, MX$198.39, R$57.30.

Why this source: it is the only official table we found with all these currencies on one recent day. The IMF's representative rates (checked for 2026-11-30) and the ECB's reference rates (2026-12-17) have no Taiwan dollar, naira or Kenyan shilling [imf-rms-2026-11-30, ecb-eurofxref-2026-12-17]. The US Treasury's reporting rates cover every currency, but they were set on 2026-09-30 and differed by 1–9 percent from the market in December (Mexican peso 18.13 against 19.84) [us-treasury-rates-2026-09-30].

What it costs: H.10 has no Nigerian naira, Kenyan shilling, Indonesian rupiah or Philippine peso. So the comparison has one Sub-Saharan country, South Africa, and no low-income country. The ITU baskets (`broadband-pricing.md`) cover them.

**Close calls.** The count changes if the dollar moves 5 percent:

| Country | Offer | Price against the USD 10 budget |
|---|---|---:|
| Mexico | 4 GB, 30 days | 0.8 % above |
| India | 200 GB, 90 days | 2.6 % below |
| Thailand | 50 GB, 30 days | 3.7 % above |
| Germany | 20 GB, 28 days | 7.8 % above |

India's headline would fall to 56 GB in 28 days (₹349) if the rupee were 3 percent stronger. Say "about USD 10" in the scene, and keep the date.

## Taxes

| Price as printed | Countries |
|---|---|
| Tax included, stated | Japan (税込), Germany (gross prices), South Africa (VAT, on the prepaid plans page), Singapore (GST, in the rates PDF) |
| Tax excluded, we added it from the page | Thailand: the page prints prices without 7 % VAT and gives the VAT-inclusive price in its data; we use that |
| Tax excluded, amount unknown | United States: "Additional taxes and fees may apply." So USD 35 is the minimum. |
| Not stated | Taiwan, India, Mexico, Brazil. The price is what is paid at the counter. India's top-up voucher "MRP ₹10, Talktime ₹7.47" suggests tax is inside. |

## Country notes

**Taiwan.** Chunghwa's prepaid 5G 計量6GB: NT$300, 6 GB, 60 days. Buying it again adds the data and restarts the 60 days, but two cost NT$600. Data stops when used up. The page defines 1 GB as 1,024 MB. Unlimited passes exist: one hour for NT$35, 72 hours for NT$300, 30 days for NT$899. Campaign packs dated 2026-11-16 to 12-31 and student plans are excluded.

**Japan.** Docomo sells no prepaid data for consumers that we could find. The cheapest plan a new customer can take is ahamo: ¥3,135 a month up to 40 GB, ¥4,125 up to 60 GB, ¥5,115 up to 120 GB, postpaid. ドコモ mini2 (6 GB) costs ¥3,278; family and card discounts bring it to ¥858 only with other Docomo services. ドコモ mini (4 GB, ¥2,750) closed to new customers on 2026-11-30. A Docomo customer can add 1 GB for ¥550, so USD 10 adds 2 GB to an existing plan.

**Singapore.** hi! by Singtel: the cheapest plan for all adults is S$15 for 30 days with 500 GB (in Singapore and four nearby countries). People aged 60 and over pay S$7; numbers ported from another operator's postpaid line pay S$10 for 12 months "for a limited time". "Unlimited" (S$35) means a 1,200 GB fair-use limit. Without a plan, data costs 6.4 cents per 10 KB: USD 10 would buy about 2 MB (our calculation).

**India.** Jio's ₹899 plan: 2 GB a day for 90 days plus 20 GB, with unlimited calls. The 28-day ₹349 plan gives 56 GB. Its cheapest plan with data is ₹189 for 2 GB in 28 days. The ₹399 plan says "Unlimited 4G and 5G data" with no limit, speed or fair-use rule on the tariff page; it is marked `unlimited`, not counted, and must not be drawn as infinite. After the daily quota, plans fall to 64 kbit/s where the page says so.

**Thailand.** True's prepaid list: 10 GB for 30 days at ฿214, sold with a McDonald's discount code. The 30-day 50 GB pack at up to 20 Mbit/s costs ฿352.03, just above. Many packs cap the speed (4, 8, 15, 20 Mbit/s), and the general terms may limit users of 100 GB or more to 3 Mbit/s, depending on the package. The page lists 11 prepaid packs; a fuller list behind a menu could not be opened, so a better 30-day pack may exist.

**South Africa.** Vodacom: 10 GB anytime data for 30 days, R149, plus 10 GB "Night Owl" for night use. The same data for less exists only in the VodaPay app (15 GB, R169). Bundles can be bought without limit; when one runs out, data stops unless the customer opted in to out-of-bundle rates.

**Germany.** O2's price list of July 2026, still linked on 2026-12-17. Prepaid S: 20 GB per four weeks for €9.99, 72 cents above the budget. Within it: Data Pack S, 1 GB for four weeks at €3.99, on the basic O2 Prepaid tariff without a monthly fee. Day Pack L: 25 GB for 24 hours at €5.99.

**Mexico.** Movistar: MX$150 for 3 GB in 25 days, MX$200 for 4 GB in 30 days. Each recharge adds YouTube-only, TikTok-only and app-only data, not counted. A port-in promotion (10 GB for MX$100) runs until 2027-01-15 and is excluded.

**Brazil.** Claro Prezão: R$30 for 17 GB in 30 days plus 3 GB for YouTube. The FAQ on the same page says "17GB sendo 3GB de YouTube", which would mean 14 GB; the offer card and the renewal text say 17 + 3. Cheaper "partial renewals" (R$25, R$20) are only for customers whose credit is short.

**United States.** Verizon Prepaid: 2 GB for USD 35 a month (30 with Auto Pay from the second month, card required), 15 GB for USD 40, "Unlimited" for USD 50 with slower data after 50 GB in congestion. A 5 GB data line costs USD 10, but only as an extra line on a paid account, and before taxes. Verizon also owns prepaid brands that sell cheaper plans (Total Wireless, Straight Talk, Visible); we did not check them. So: "USD 10 buys no plan from Verizon Prepaid", not "from any US operator".

## Which operator

We wanted the operator with the most mobile subscriptions, because ITU's baskets use the same rule. In eight countries it is the operator ITU used for its 2025 mobile basket [itu-ipb-2025-baskets]. Where a regulator or the operator gives a number, it agrees: Docomo 33.0 percent of contracts in Japan [jpn-mic-whitepaper-2026], Jio 529 million wireless broadband subscribers in India against Airtel's 380 million [ind-trai-pr166-2026], True 48.6 million in Thailand [tha-true-q2-2026-results].

Two countries are not representative:

- **Mexico**: Telcel, by far the largest, and AT&T México answered HTTP 403. Movistar is much smaller.
- **Brazil**: Vivo answered with a robot check. Claro is one of three national operators; we did not verify its rank.

Germany: Telekom answered with an empty page (HTTP 202, a bot check), so we used O2, which is ITU's operator for Germany.

## Sites that refused

We stopped at once and did not retry: www.telekom.de (HTTP 202, empty), www.telcel.com (403), www.att.com.mx (403), www.vivo.com.br and vivo.com.br (403, Cloudflare check). Pages drawn by JavaScript were rendered once in a headless browser (Jio, Verizon, ahamo, O2's web page), as the brief allows. ahamo.com failed the plain fetch with a TLS error, not a refusal.

## Limits

- One operator per country, one day. Other operators, brands and sub-brands may sell more for less.
- Offers change often: Docomo changed prices on 2026-12-01, many packs carry bonuses until 2026-12-31.
- Validity differs: 90 days in India, 60 in Taiwan, 28–30 elsewhere. Do not draw 200 GB and 10 GB as the same month.
- Speed differs: Thai packs are capped at 4–20 Mbit/s, the German one at 300. GB says nothing about speed.
- These are published offers. Nothing here is measured use or a typical bill.

## Licence

Operator pages are copyrighted and stay in `.work/part-08/pricing/cache/`. The site may show the facts: operator, price, allowance, validity, conditions, with the operator's name and a link. The Federal Reserve rates are public domain ("information on Board's website is in the public domain and may be copied and distributed without permission. Please cite to the Board as the source").

## For the scene

- Show the GB of the `headline` rows as volume, with the days beside each: "200 GB · 90 days". Countries without a headline show an empty place and the next step: "USD 10: nothing. USD 11.57: 500 GB."
- Germany and Singapore show the step best. India shows the most data. Japan and the United States show that USD 10 is not a plan at all.
- Do not claim: "USD 10 buys X GB in country Y" without the operator and date; "unlimited"; that Movistar or Claro stand for their country; anything about Nigeria or Kenya from this table.
- Suggested copy that the data supports: "The same money buys a very different amount of Internet." and "Sometimes a few cents decide whether you can buy a month of Internet at all."
