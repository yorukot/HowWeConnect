# Part 02: data contract

The research agents fill the raw tables; the visualisation reads one compact file built from
them. Ids are stable and never shown; names live in the locale files.

`data/raw/traffic-mix/<source-id>.json`, one per report, exactly as published:

```json
{
  "source": "sandvine-gipr-2024",
  "published": "2024-03",
  "observationPeriod": "as stated in the report, or null",
  "population": "who and what was measured, in our words",
  "tables": [
    {
      "id": "content-mobile-downstream",
      "reference": "Table 5",
      "page": 0,
      "dimension": "content | category | application",
      "network": "mobile | fixed",
      "direction": "downstream | upstream | total",
      "denominator": "what 100 % is, in our words",
      "rows": [{ "label": "as printed", "id": "on-demand-streaming", "share": "57", "perSubscriberMB": null }],
      "printedTotal": "100",
      "notes": []
    }
  ]
}
```

Shares are strings with the digits that were printed. A value that is not reported is `null`,
never 0. Remarks about disagreements go into `notes`.

Ids used so far: on-demand-streaming, live-streaming, file-delivery, gaming, video-calls,
web-browsing, messaging, voice-calls, other; youtube, facebook, tiktok, instagram, snapchat,
netflix, disney-plus, whatsapp, telegram, x, operator-content, amazon-prime, xbox-live, other;
meta, alphabet, bytedance, snap, netflix-inc, disney, telegram-owner, x-corp, amazon, microsoft.

`src/lib/data/traffic-mix.json` is built from these by `scripts/data/build_mix.py`:

```json
{
  "period": "2023",
  "residual": "other",
  "distributions": {
    "content-mobile": {
      "source": "sandvine-gipr-2024-traffic-mix", "table": "Table 5", "page": 11,
      "dimension": "content", "network": "mobile", "digits": 1,
      "total": { "value": 1575, "unit": "megabyte", "digits": 0, "table": "Table 3" },
      "shares": [["on-demand-streaming", 57.1428571429], ["other", 10.2222222222]],
      "volumes": { "on-demand-streaming": { "value": 900, "unit": "megabyte", "digits": 0, "printedShare": "57" } }
    },
    "apps-mobile": {},
    "apps-fixed": {}
  },
  "owners": { "facebook": "meta" },
  "figures": {
    "streaming": {
      "distribution": "content-mobile", "rows": ["on-demand-streaming", "live-streaming"],
      "share": 63.9365079365, "digits": 0,
      "volume": { "value": 1007, "unit": "megabyte", "digits": 0 }
    }
  },
  "names": { "facebook": "Facebook", "meta": "Meta" }
}
```

- `shares` are percent of all downloads on that network, unrounded, and add up to 100. The residual row is last.
- `digits` next to a share: decimals that the rounding of the printed volumes supports. In a volume: decimals to show.
- `volumes` and `total` are per subscriber and day. `unit` is an `Intl` unit id. `printedShare` is the percentage in the report, `null` for the residual row, which is our own figure.
- `figures` are the sums and shares that the story states. Their formulas are in `data/calculations/derivations.json` under `mix`.
- `owners` holds only applications with an owner. `operator-content` has none.
- `names` holds names of products and companies, which are the same in every language. `operator-content`, `other` and the kinds of content are descriptions; the locale files name them.
