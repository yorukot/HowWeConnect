"""Checks the research archive, the published numbers and the shipped data against each other.

Uses only the standard library. Exits with status 1 and a list of problems if anything fails.
Run:  python3 scripts/validation/validate.py              everything
      python3 scripts/validation/validate.py mix travel   only these parts
"""

import ast
import datetime
import hashlib
import json
import math
import pathlib
import re
import struct
import sys
from fractions import Fraction as F

ROOT = pathlib.Path(__file__).resolve().parents[2]
problems: list[str] = []
passed = 0


def check(ok, message):
    global passed
    if ok:
        passed += 1
    else:
        problems.append(message)
    return ok


def load(path):
    return json.loads((ROOT / path).read_text())


# ── Sources ──────────────────────────────────────────────────────────────────


def check_sources(facts):
    manifest = load("data/sources/manifest.json")
    records = {s["id"]: s for s in manifest["sources"]}
    check(len(records) == len(manifest["sources"]), "manifest: duplicate source ids")
    today = datetime.date.fromisoformat(facts["updated"])
    for sid, s in records.items():
        for key in ("title", "publisher", "url", "retrieved", "license", "verifiedBy"):
            check(s.get(key), f"manifest: {sid} has no {key}")
        check(str(s.get("url", "")).startswith(("https://", "http://")), f"manifest: {sid} has no web address")
        check(datetime.date.fromisoformat(s["retrieved"]) <= today, f"manifest: {sid} was retrieved after the last update")
        check(isinstance(s.get("redistributable"), bool), f"manifest: {sid} does not say whether it may be redistributed")

    files = sorted(p for p in (ROOT / "data/sources").glob("*.json") if p.name != "manifest.json")
    archive = {r["id"] for p in files for r in _records(json.loads(p.read_text()))}
    check(archive >= set(records), f"manifest: not in the archive: {sorted(set(records) - archive)}")

    shown = load("src/lib/data/sources.json")
    for sid, s in shown.items():
        check(sid in records, f"site: {sid} is not in the manifest")
        check(s["url"] == records.get(sid, {}).get("url"), f"site: {sid} links somewhere else than the manifest")
    for mid, m in facts["measurements"].items():
        check(m["source"] in records, f"{mid}: unknown source {m['source']}")
        check(m["source"] in shown, f"{mid}: its source {m['source']} is not listed on the site")

    info = (ROOT / "src/lib/i18n/locales/en/info.ts").read_text()
    # The notes of Part 08 are kept in one file for each scene.
    info += "".join(p.read_text() for p in sorted((ROOT / "src/lib/i18n/locales/en/divide").glob("*.ts")))
    cited = set(re.findall(r"\]\(source:([a-z0-9-]+)\)", info))
    listed = {i for group in re.findall(r"sources:\s*\[(.*?)\]", info, re.S) for i in re.findall(r"'([a-z0-9-]+)'", group)}
    for sid in cited | listed:
        check(sid in shown, f"information panel: {sid} has no record")
    check(cited <= listed, f"information panel: cited but not listed: {sorted(cited - listed)}")
    check(set(shown) <= listed, f"information panel: never listed: {sorted(set(shown) - listed)}")
    return len(records)


def _records(node):
    if isinstance(node, dict):
        if "id" in node and "url" in node:
            yield node
        for v in node.values():
            yield from _records(v)
    elif isinstance(node, list):
        for v in node:
            yield from _records(v)


PART08_KINDS = {"measured", "estimated", "modelled", "published-offer", "calculated", "illustrative"}


def check_part08_sources(facts):
    """Part 08 keeps its records in data/sources/part08-*.json, which build_facts.py adds to the manifest. Each record has the
    repository's fields, and every source named in data/processed/part-08 has a record."""
    today = datetime.date.fromisoformat(facts["updated"])
    others = {}
    for p in sorted((ROOT / "data/sources").glob("*.json")):
        if p.name != "manifest.json" and not p.name.startswith("part08-"):
            for r in _records(json.loads(p.read_text())):
                others[r["id"]] = r
    records = {}
    for p in sorted((ROOT / "data/sources").glob("part08-*.json")):
        for r in json.loads(p.read_text()):
            sid = r.get("id")
            check(sid not in records, f"{p.name}: {sid} is recorded twice in Part 08")
            records[sid] = r
            if sid in others:
                check(others[sid]["url"] == r.get("url"), f"{p.name}: {sid} has another address than in the other source files")
            for key in ("title", "publisher", "retrieved", "license", "verifiedBy", "kind"):
                check(r.get(key), f"{p.name}: {sid} has no {key}")
            for key in ("url", "published", "period"):
                check(key in r, f"{p.name}: {sid} has no {key} (null if unknown)")
            check(isinstance(r.get("redistributable"), bool), f"{p.name}: {sid} does not say whether it may be redistributed")
            check(r.get("kind") in PART08_KINDS, f"{p.name}: {sid} has an unknown kind {r.get('kind')}")
            own = r.get("kind") in ("calculated", "modelled", "illustrative") or str(r.get("license", "")).startswith("Ours")
            check(own or str(r.get("url", "")).startswith(("https://", "http://")), f"{p.name}: {sid} has no web address")
            retrieved = str(r.get("retrieved", ""))[:10]
            check(re.fullmatch(r"\d{4}-\d{2}-\d{2}", retrieved) and datetime.date.fromisoformat(retrieved) <= today,
                  f"{p.name}: {sid} has no retrieval date on or before {today}")

    known = set(records) | set(others) | {"calculated"}
    cited = {}
    for p in sorted((ROOT / "data/processed/part-08").rglob("*")):
        if p.suffix == ".csv":
            rows = list(__import__("csv").DictReader(p.open(encoding="utf-8")))
            for row in rows:
                for column in ("source", "sources"):
                    for token in (row.get(column) or "").split(";"):
                        if token.strip():
                            cited.setdefault(token.strip(), p)
        elif p.suffix == ".json":
            stack = [json.loads(p.read_text())]
            while stack:
                node = stack.pop()
                if isinstance(node, dict):
                    for k, v in node.items():
                        if k in ("source", "sources") and isinstance(v, str):
                            for token in v.split(";"):
                                if re.fullmatch(r"[a-z0-9][a-z0-9.-]+", token.strip()):
                                    cited.setdefault(token.strip(), p)
                        else:
                            stack.append(v)
                elif isinstance(node, list):
                    stack.extend(node)
    for token, p in sorted(cited.items()):
        check(token in known, f"{p.relative_to(ROOT)}: unknown source {token}")
    return len(records)


# ── Arithmetic ───────────────────────────────────────────────────────────────


def evaluate(formula, names):
    """Exact value of + − × ÷ over named quantities; nothing else is allowed."""

    def walk(n):
        if isinstance(n, ast.Expression):
            return walk(n.body)
        if isinstance(n, ast.Constant) and isinstance(n.value, int):
            return F(n.value)
        if isinstance(n, ast.Name):
            return names[n.id]
        if isinstance(n, ast.Attribute):
            return names[f"{n.value.id}.{n.attr}"]
        if isinstance(n, ast.BinOp):
            a, b = walk(n.left), walk(n.right)
            match n.op:
                case ast.Add():
                    return a + b
                case ast.Sub():
                    return a - b
                case ast.Mult():
                    return a * b
                case ast.Div():
                    return a / b
        raise ValueError(f"not allowed in a formula: {ast.dump(n)}")

    return walk(ast.parse(formula, mode="eval"))


def close(a, b, rel=1e-11):
    return a == b or abs(float(a) / float(b) - 1) < rel


def check_arithmetic(facts):
    spec = load("data/calculations/derivations.json")
    names = {k: F(v) for k, v in spec["constants"].items()}
    names |= {k: F(m["value"]) for k, m in facts["measurements"].items()}
    check(set(spec["formulas"]) == set(facts["derived"]), "derivations and published values do not cover the same ids")
    values = {}
    for key, formula in spec["formulas"].items():
        values[key] = evaluate(formula, names)
        check(close(values[key], F(facts["derived"][key])), f"{key}: {formula} = {float(values[key])}, published {facts['derived'][key]}")

    height = names["hdd.height"]
    marks = {m["id"]: m for m in facts["milestones"]}
    for mid, formula in spec["milestones"].items():
        if mid == "about":
            continue
        goal = evaluate(formula, names)
        n = marks[mid]["drives"]
        check(n * height >= goal > (n - 1) * height, f"milestone {mid}: {n} drives is not the fewest that reach {float(goal)} m")
    for m in facts["milestones"]:
        check(F(m["height"]) == m["drives"] * height, f"milestone {m['id']}: wrong height")

    # What the sentences say, checked against the numbers rather than against themselves.
    check(values["traffic.zettabytes"] == F("9.2"), "text: 9.2 zettabytes")
    check(values["hdd.count"] == 10**9, "text: one billion hard drives")
    check(F("0.99") < values["hdd.stack"] / 20_000_000 < 1, "text: nearly 20,000 kilometers")
    check(values["hdd.countYear"] == F("9.2e9") and values["hdd.stackYear"] == F("183908e3"), "text: 9.2 billion drives, 183,908 kilometers")
    check(F(291) < values["traffic.terabytesPerSecond"] < 292, "text: nearly 292 terabytes every second")

    site = load("src/lib/data/facts.json")
    check(site["year"] == facts["year"] and site["updated"] == facts["updated"], "site data is from another build")
    for key, m in facts["measurements"].items():
        check(close(site["measurements"][key]["value"], F(m["value"])), f"site: {key} differs from the archive")
    for key, v in facts["derived"].items():
        check(close(site["derived"][key], F(v)), f"site: {key} differs from the archive")


# ── Traffic shares ───────────────────────────────────────────────────────────


MEGABYTES = {"KB": F(1, 1000), "MB": F(1), "GB": F(1000), "megabyte": F(1), "gigabyte": F(1000)}


def printed_volume(text):
    """Megabytes of a printed volume, and the most that rounding can have changed it by."""
    number, unit = text.split()
    return F(number) * MEGABYTES[unit], MEGABYTES[unit] / 10 ** len(number.partition(".")[2]) / 2


def printed_range(row):
    """Lowest and highest value that a printed percentage can stand for."""
    half = F(1, 10 ** len(row["share"].partition(".")[2])) / 2
    return F(row["share"]) - half, F(row["share"]) + half


def common_base(rows):
    """Range of totals for which every printed volume is the printed percentage of it."""
    bounds = []
    for r in rows:
        (v, e), (low, high) = printed_volume(r["perSubscriberPrinted"]), printed_range(r)
        bounds.append(((v - e) / high * 100, (v + e) / low * 100))
    return max(b[0] for b in bounds), min(b[1] for b in bounds)


def check_mix():
    mix = load("src/lib/data/traffic-mix.json")
    report = load("data/raw/traffic-mix/sandvine-gipr-2024.json")
    owners = {r["id"]: r for r in load("data/raw/traffic-mix/ownership.json")}
    shown = load("src/lib/data/sources.json")
    tables = {t["id"]: t for t in report["tables"]}
    for t in report["tables"]:
        check(len({r["id"] for r in t["rows"]}) == len(t["rows"]), f"{t['id']}: an id appears twice")
        for r in t["rows"]:
            if r["perSubscriberMB"] is not None:
                value, _ = printed_volume(r["perSubscriberPrinted"])
                check(close(value, r["perSubscriberMB"]), f"{t['id']}: {r['id']} is converted wrongly")

    volumes = {i: {r["id"]: printed_volume(r["perSubscriberPrinted"]) for r in t["rows"]} for i, t in tables.items() if t["dimension"] != "brand"}
    added = sum(v for v, _ in volumes["category-mobile-downstream"].values())
    totals = {"mobile": F(round(added)), "fixed": printed_volume(tables["category-fixed-downstream"]["printedVolumeTotal"])[0]}
    for network, total in totals.items():
        value, half = printed_volume(tables[f"category-{network}-downstream"]["printedVolumeTotal"])
        check(abs(total - value) <= half, f"all {network} downloads: {float(total)} MB does not round to the printed total")

    # Tables 2 to 5 are shares of all downloads: each printed share agrees with its volume.
    for name in ("category-fixed", "category-mobile", "content-fixed", "content-mobile"):
        rows = tables[f"{name}-downstream"]["rows"]
        total = totals[name.split("-")[1]]
        low, high = common_base([r for r in rows if F(r["share"]) > 0])
        check(low <= total <= high, f"{name}: printed shares and volumes do not fit {float(total)} MB")
    # Tables 6 and 7 are not, which is why the shares are computed. The panel states both bases.
    for network, (low, high) in {"mobile": (1126, 1139), "fixed": (11447, 12353)}.items():
        base = common_base(tables[f"application-{network}-downstream"]["rows"])
        check((round(base[0]), round(base[1])) == (low, high), f"applications, {network}: base is {float(base[0]):.1f} to {float(base[1]):.1f} MB")
        check(base[1] < totals[network] * F(9, 10), f"applications, {network}: the printed shares may be of all downloads after all")

    names = {"mobile.total": totals["mobile"], "fixed.total": totals["fixed"]}
    raw_of = {"content-mobile": "content-mobile-downstream", "apps-mobile": "application-mobile-downstream", "apps-fixed": "application-fixed-downstream"}
    check(set(mix["distributions"]) == set(raw_of), "shares: not the three expected distributions")
    checked = 0
    for key, raw in raw_of.items():
        d, table = mix["distributions"][key], tables[raw]
        total = totals[table["network"]]
        group = key.split("-")[0] if key.startswith("content") else table["network"]
        names |= {f"{group}.{i.replace('-', '_')}": v for i, (v, _) in volumes[raw].items()}
        check(d["source"] in shown, f"{key}: its source {d['source']} is not listed on the site")
        check((d["table"], d["page"]) == (table["reference"], table["page"]), f"{key}: wrong table or page")
        check(F(str(d["total"]["value"])) * MEGABYTES[d["total"]["unit"]] == total, f"{key}: wrong total")
        shares = dict(d["shares"])
        check(len(shares) == len(d["shares"]) and set(shares) == set(d["volumes"]), f"{key}: shares and volumes list different rows")
        check(abs(sum(F(str(s)) for s in shares.values()) - 100) < F(1, 10**9), f"{key}: shares add up to {sum(shares.values())}")

        listed = {i: v for i, (v, _) in volumes[raw].items() if i in shares and i != mix["residual"]}
        for i, v in listed.items():
            row = next(r for r in table["rows"] if r["id"] == i)
            own = d["volumes"][i]
            check(close(F(str(shares[i])), v * 100 / total), f"{key}: {i} is {shares[i]}, recomputed {float(v * 100 / total)}")
            check(F(str(own["value"])) * MEGABYTES[own["unit"]] == v, f"{key}: {i} has another volume than the table")
            check(own["printedShare"] == row["share"], f"{key}: {i} has another printed share than the table")
            if key == "content-mobile":
                low, high = printed_range(row)
                check(low <= v * 100 / total <= high, f"{key}: {i} is printed as {row['share']} % but computed as {shares[i]}")
            else:
                check(v * 100 / total < F(row["share"]), f"{key}: {i} is not lower than the printed share, as the panel says")
        # The rest is what is left, and nothing disappears into it without being accounted for.
        rest = total - sum(listed.values())
        check(close(F(str(shares[mix["residual"]])), rest * 100 / total), f"{key}: the rest is not total minus listed rows")
        check(d["volumes"][mix["residual"]]["printedShare"] is None, f"{key}: the rest is our own figure, not a printed one")
        for i, (v, _) in volumes[raw].items():
            check(i in shares or v / total < F(1, 10**4), f"{key}: {i} is missing")
        if key != "content-mobile":
            check(sorted(listed.values(), reverse=True) == list(listed.values()), f"{key}: not in order of size")
        checked += len(shares)

    # Owners.
    apps = {i for key in ("apps-mobile", "apps-fixed") for i, _ in mix["distributions"][key]["shares"]} - {mix["residual"]}
    archive = {r["id"] for name in ("traffic-mix", "traffic-method", "application-ownership") for r in _records(load(f"data/sources/{name}.json"))}
    for app in apps:
        record = owners.get(app)
        check(record is not None, f"{app}: no ownership record")
        if record is None:
            continue
        check(mix["owners"].get(app) == record["parentId"], f"{app}: owner differs from the record")
        check(app in mix["names"] or record["parentId"] is None, f"{app}: no name")
        check(set(record["sources"]) <= archive, f"{app}: unknown source for its owner")
        check(bool(set(record["sources"]) & set(shown)), f"{app}: no source for its owner is listed on the site")
        started = record["validFrom"]
        check(started is None or started[:4] <= mix["period"], f"{app}: the owner is later than the data")
        check(record["validTo"] is None or record["validTo"][:4] > mix["period"], f"{app}: the owner is earlier than the data")
    check(set(mix["owners"]) <= apps, "owners: an application that no table lists")
    check(set(mix["owners"].values()) <= set(mix["names"]), "owners: a company without a name")

    # Figures of the story, from the formulas in the archive.
    formulas = load("data/calculations/derivations.json")["mix"]["figures"]
    figures = mix["figures"]
    check(set(formulas) == set(figures), "derivations and published shares do not cover the same figures")
    for key, formula in formulas.items():
        value, f = evaluate(formula, names), figures[key]
        d = mix["distributions"][f["distribution"]]
        check(close(value, F(str(f["share"]))), f"{key}: {formula} = {float(value)}, published {f['share']}")
        check(abs(sum(F(str(dict(d["shares"])[i])) for i in f["rows"]) - value) < F(1, 10**9), f"{key}: is not the sum of its rows")
    for company in ("meta", "alphabet", "bytedance"):
        listed = {i for i, _ in mix["distributions"]["apps-mobile"]["shares"] if mix["owners"].get(i) == company}
        check(set(figures[company]["rows"]) == listed, f"{company}: not exactly its listed applications")

    # What the sentences say, checked against the numbers rather than against themselves.
    stated = {"streaming": "64", "on-demand": "57", "live": "7", "messaging": "2", "top-apps": "38.5", "top-companies": "45.3", "netflix-mobile": "5", "netflix-fixed": "10"}
    for key, text in stated.items():
        check(f"{figures[key]['share']:.{figures[key]['digits']}f}" == text, f"text: {key} is {figures[key]['share']}, not {text} %")
    check(figures["on-demand"]["rows"] + figures["live"]["rows"] == figures["streaming"]["rows"], "text: streaming is on-demand and live")
    table5, appendix = (tables[f"content-mobile-downstream{end}"]["rows"] for end in ("", "-appendix"))
    check([(r["share"], r["perSubscriberPrinted"]) for r in table5] == [(r["share"], r["perSubscriberPrinted"]) for r in appendix], "text: the appendix has the same numbers in the same order")
    swapped = {r["id"]: r["share"] for r in appendix}
    check((swapped["live-streaming"], swapped["file-delivery"]) == ("11", "7"), "text: the appendix exchanges live streaming and file delivery")
    check(int(swapped["on-demand-streaming"]) + int(swapped["live-streaming"]) == 68, "text: 68 % streaming by the appendix")
    social = ("facebook", "tiktok", "instagram", "snapchat", "x")
    check(sum(int(d["share"]) for d in tables["application-mobile-downstream"]["rows"] if d["id"] in social) == 48, "text: 48 % for five social apps")
    check(sum(names[f"mobile.{i}"] for i in social) <= volumes["category-mobile-downstream"]["social-media"][0], "text: the volumes of the social apps fit their category")
    printed = {n: next(r["share"] for r in tables[f"category-{n}-downstream"]["rows"] if r["id"] == "social-media") for n in totals}
    check(printed == {"mobile": "35", "fixed": "18"}, "text: social media has 35 % on mobile and 18 % on fixed networks")
    brands = {r["id"]: r["share"] for r in tables["brand-mobile-total"]["rows"]}
    check((brands["meta"], brands["alphabet"], brands["tiktok"]) == ("22", "20", "12"), "text: brands in Table 1")
    check(F(17, 2) < totals["fixed"] / totals["mobile"] < F(19, 2), "text: about nine times as much on fixed networks")
    for i in ("youtube", "netflix", "facebook"):
        v, e = volumes["application-fixed-downstream"][i]
        t, te = printed_volume(tables["category-fixed-downstream"]["printedVolumeTotal"])
        spread = max((v + e) / (t - te) - v / t, v / t - (v - e) / (t + te)) * 100
        check(spread < F(1, 2), f"text: {i} on fixed networks is known to within half a point")
    return checked


# ── People and machines ──────────────────────────────────────────────────────


def published(record):
    """Value of a raw record in whole units, and the most that rounding can have changed it by."""
    text = str(record["value"]).replace(",", "").replace("\u202f", "").replace("\u00a0", "").replace(" ", "")
    digits = re.fullmatch(r"(?:around)?(\d+(?:\.(\d+))?)", text)
    if digits is None:
        raise ValueError(f"{record['id']}: {record['value']!r} is not one number")
    scale = {"thousand": 10**3, "million": 10**6, "billion": 10**9}.get(record["unit"].split()[0], 1)
    return F(digits[1]) * scale, F(scale, 10 ** len(digits[2] or "")) / 2


def largest_remainder(shares, units):
    total = sum(shares.values())
    quota = {i: s * units / total for i, s in shares.items()}
    out = {i: math.floor(q) for i, q in quota.items()}
    for i in sorted(quota, key=lambda i: out[i] - quota[i])[: units - sum(out.values())]:
        out[i] += 1
    return out


def check_users():
    users = load("src/lib/data/users.json")
    shown = load("src/lib/data/sources.json")
    spec = load("data/calculations/derivations.json")["users"]
    raw = {r["id"]: r for name in ("connected", "bots") for r in load(f"data/raw/machines/{name}.json")["records"]}
    archive = {r["id"] for name in ("machines-connected", "machines-bots") for r in _records(load(f"data/sources/{name}.json"))}
    for r in raw.values():
        check(r["source"] in archive, f"{r['id']}: unknown source {r['source']}")
    names = {}
    for i, r in raw.items():
        try:
            names[i.replace("-", "_")] = published(r)[0]
        except ValueError:
            pass  # printed as a range or as words; a formula that needs it fails below
    known = lambda formula: set(re.findall(r"[a-z]\w*", formula))

    check(set(users["distributions"]) == set(spec["shares"]), "users: derivations and published shares do not cover the same totals")
    checked = 0
    used = {}
    for key, formulas in spec["shares"].items():
        d = users["distributions"][key]
        shares = {i: F(str(s)) for i, s in d["shares"]}
        check(list(shares) == list(formulas) == list(d["rows"]), f"{key}: shares, rows and derivations differ")
        for i, formula in formulas.items():
            check(close(evaluate(formula, names), shares[i]), f"{key}: {i} is {float(shares[i])}, recomputed {float(evaluate(formula, names))}")
        used[key] = set().union(*map(known, formulas.values()))
        listed = {r["record"].replace("-", "_") for r in d["rows"].values() if r["record"]}
        check(listed == used[key], f"{key}: rows name other records than the derivation")
        # Printed shares may miss 100 by their rounding, and by no more.
        miss = abs(sum(shares.values()) - 100)
        check(miss <= F(len(shares), 2 * 10 ** d["digits"]), f"{key}: shares add up to {float(sum(shares.values()))}")
        check(miss < F(1, 10**8) or all(r["record"] and r["amount"] is None for r in d["rows"].values()), f"{key}: only printed shares may miss 100")
        records = [raw[r["record"]] for r in d["rows"].values() if r["record"]]
        check(d["source"] in shown, f"{key}: its source {d['source']} is not listed on the site")
        check({r.get("status", "measured") for r in records} == {d["kind"]}, f"{key}: is not all {d['kind']}")
        check(d["observed"] == records[0]["period"] and d["period"][-4:] in d["observed"], f"{key}: wrong period")
        if "group" in records[0] and len(records) > 1:
            check(len({r["group"] for r in records}) == 1, f"{key}: mixes records of different groups")
        for i, r in d["rows"].items():
            if r["record"] is None:
                check(len(shares) == 2 and shares[i] == 100 - sum(s for k, s in shares.items() if k != i), f"{key}: {i} has no record and is not the rest")
                continue
            check((r["source"], r["reference"]) == (raw[r["record"]]["source"], raw[r["record"]]["reference"]), f"{key}: {i} has another source than its record")
            check(r["source"] in shown, f"{key}: {r['source']} is not listed on the site")
            if r["amount"]:
                check(r["amount"]["value"] == published(raw[r["record"]])[0], f"{key}: {i} has another amount than its record")
                shown_as = F(f"{r['amount']['value'] / r['amount']['scale']:.{r['amount']['digits']}f}") * r["amount"]["scale"]
                check(shown_as == r["amount"]["value"], f"{key}: the amount of {i} loses digits when shown")
        checked += len(shares)
    # One record, one total: nothing is carried from one picture into another.
    pairs = [(a, b) for a in used for b in used if a < b]
    check(all(not used[a] & used[b] for a, b in pairs), "users: two totals share a record")

    check(set(users["figures"]) == set(spec["figures"]), "users: derivations and figures differ")
    for key, formula in spec["figures"].items():
        check(evaluate(formula, names) == users["figures"][key], f"{key}: {formula} is not {users['figures'][key]}")
    context = users["context"]
    check(set(context) == set(spec["context"]), "users: derivations and context differ")
    for key, formula in spec["context"].items():
        v = context[key]
        check(close(evaluate(formula, names), F(str(v["value"]))), f"{key}: {formula} is not {v['value']}")
        check({r.replace("-", "_") for r in v["records"]} == known(formula), f"{key}: names other records than the derivation")
        check(set(v["sources"]) == {raw[r]["source"] for r in v["records"]}, f"{key}: names other sources than its records")
        check(set(v["sources"]) <= set(shown), f"{key}: a source is not listed on the site")

    # What the sentences say, checked against the numbers rather than against themselves.
    units = {k: largest_remainder({i: F(str(s)) for i, s in d["shares"]}, d["units"]) for k, d in users["distributions"].items()}
    stated = {
        "people-online": {"online": 76, "offline": 24},
        "mobile-connections": {"personal": 64, "machines": 36},
        "belgium-sims": {"machines": 40, "personal": 60},
        "belgium-data": {"machines": 3, "personal": 997},
        "page-requests": {"people": 43, "other-bots": 48, "googlebot": 5, "ai-bots": 4},
        "all-requests": {"machines": 30, "people": 70},
        "crawler-purpose": {"training": 80, "search": 18, "user-action": 2},
    }
    for key, want in stated.items():
        check(units[key] == want, f"text: {key} fills {units[key]}, not {want}")
    check(sum(n for i, n in units["page-requests"].items() if i != "people") == round(context["machines-pages"]["value"]) == 57, "text: 57 of 100 page requests")
    check(round(users["figures"]["peopleOnline"] / 10**9, 1) == 6.3 and users["figures"]["peopleOffline"] == 2 * 10**9, "text: 6.3 billion online, 2 billion offline")
    online, share = names["people_online_2026"], names["people_online_2026_share"]
    check(round(float(online * 100 / share - online) / 10**9) == 2, "text: 2 billion offline also by subtraction")
    (m, dm), (p, dp) = published(raw["iot-cellular-2026"]), published(raw["mobile-subscriptions-2026"])
    check(F(35) < (m - dm) * 100 / (m - dm + p + dp) and (m + dm) * 100 / (m + dm + p - dp) < F(36), "text: machines have 35 to 36 % of mobile connections whatever the rounding")
    check(m > names["mobile_subscriptions_2026"] - names["smartphone_subscriptions_2026"] - names["mobile_pc_tablet_router_2026"], "text: the machines do not fit into the subscriptions")
    china, rest = names["china_iot_2026_10"], names["mobile_subscriptions_2026"] - names["china_mobile_subscriptions_2026"]
    check(china * 2 > m and (m - china) / (m - china + rest) < m / (m + p), "text: China has more than half of the machines, and the share elsewhere is smaller")
    at_home = F(1187) * 10**6
    check("1 187 at home" in re.sub(r"\s", " ", raw["belgium-mobile-traffic-2024"]["notes"]), "text: Belgian data used at home")
    check(round(float(names["belgium_m2m_traffic_2024"] * 1000 / (names["belgium_m2m_traffic_2024"] + at_home))) == 3, "text: 3 of 1,000 also without use abroad")
    check(names["belgium_m2m_traffic_2024"] * 300 < names["belgium_m2m_traffic_2024"] + names["belgium_mobile_traffic_2024"], "text: less than a third of one drive in 100")
    check(round((1 - 8.414 / 9.065) * 100) == 7 and "from 9.065 to 8.414" in raw["belgium-m2m-sims-2024"]["notes"], "text: the regulator's later correction of 7 %")
    check("197 economies" in raw["people-survey-reporting"]["unit"], "text: 197 economies")
    return checked


# ── How data travels ─────────────────────────────────────────────────────────


CONNECTIVITY = ("home", "networks", "cellular", "architecture", "panel")
LAYOUT = "src/lib/travel/layout"


def curve(points, bend, corner=8):
    """The line of a cable: straight pieces, and a parabola at every corner."""
    line = [points[0]]
    for before, at, after in zip(points, points[1:], points[2:]):
        into, out = math.dist(before, at), math.dist(at, after)
        a, b = min(0.5, bend / into), min(0.5, bend / out)
        for k in range(corner + 1):
            u, v = (1 - k / corner) ** 2 * a, (k / corner) ** 2 * b
            line.append([q + u * (p - q) + v * (r - q) for p, q, r in zip(before, at, after)])
    return [*line, points[-1]]


def tightest(points, bend):
    """Smallest radius of any corner of a cable, in metres."""
    smallest = math.inf
    for before, at, after in zip(points, points[1:], points[2:]):
        a, b = ([(p - q) * min(0.5, bend / math.dist(end, at)) for p, q in zip(end, at)] for end in (before, after))
        x, y, z = a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]
        area = math.hypot(x, y, z)
        for k in range(101):
            t = k / 100
            speed = math.hypot(*(t * v - (1 - t) * u for u, v in zip(a, b)))
            if area > 1e-9:
                smallest = min(smallest, 2 * speed**3 / area)
    return smallest


def allowed(tolerance):
    """Lowest and highest value that the tolerance of a record names, such as "2.9 to 3.2" or "at least 1.2"."""
    n = r"(\d+(?:\.\d+)?)"
    if m := re.search(rf"{n}(?: \([a-z]+\))? to {n}", tolerance):
        return float(m[1]), float(m[2])
    if m := re.search(rf"at least {n}", tolerance):
        return float(m[1]), math.inf
    if m := re.search(rf"(?:at most|up to) {n}", tolerance):
        return 0, float(m[1])
    raise ValueError(f"no range in {tolerance!r}")


# What differs from the researched range on purpose. A line that is no longer needed is an error too.
EXCEPTIONS = {
    "height of the keyboard": "a low, flat keyboard of our own design; the two data sheets describe taller ones",
    "height of the equipment room": "no source gives a height for Taiwan; the range is our own first choice and not a published one",
}


def check_layout(records):
    """The invented neighbourhood keeps to what was found out about real ones."""
    home, cell, street, exchange, cables = (load(f"{LAYOUT}/{n}.json") for n in ("home", "cell", "street", "exchange", "cables"))
    dimensions = {(r["object"], r["part"]): r for rows in records.values() for r in rows.get("dimensions", [])}
    count = 0

    def within(what, value, low, high, slack=1e-6):
        nonlocal count
        count += 1
        fits = low - slack <= value <= high + slack
        if what in EXCEPTIONS:
            check(not fits, f"layout: {what} is within the range, its exception can go")
        else:
            check(fits, f"layout: {what} is {value:.4g}, researched are {low:.4g} to {high:.4g}")

    def like(what, value, thing, part, scale=1, word=""):
        """Compares with the range of a record, whose unit is `scale` metres; `word` picks one of several ranges."""
        if not check((thing, part) in dimensions, f"layout: no record for {what}: {thing}, {part}"):
            return
        low, high = allowed(str(dimensions[thing, part]["tolerance"]).partition(word)[2] if word else str(dimensions[thing, part]["tolerance"]))
        within(what, value, low * scale, high * scale)

    def extent(pair):
        return abs(pair[1] - pair[0])

    # The building with the flat.
    walk_up, flat = "walk-up apartment, hero building", "top-floor flat"
    b = home["building"]
    like("storeys of the home building", b["storeys"], walk_up, "storeys above ground")
    like("storey height of the home building", b["storey"], walk_up, "storey height, floors 2 to 5, floor to floor")
    like("ground floor of the home building", b["groundStorey"], walk_up, "storey height, ground floor with shop and arcade")
    like("front of the home building", extent(b["x"]), walk_up, "frontage, two flats and one stair")
    like("depth of the home building", extent(b["z"]), walk_up, "depth, street face to rear wall")
    like("parapet of the home building", b["parapet"], "roof of the hero building", "parapet height")
    like("balcony", home["balcony"]["depth"], walk_up, "balcony, street side, width x depth", word="depth")
    like("outer walls", home["walls"]["outer"], walk_up, "exterior and party wall, one brick, finished")
    like("inner walls", home["walls"]["inner"], walk_up, "partition wall, half brick, finished")
    like("height of the rooms", home["flat"]["ceiling"] - home["flat"]["floor"], flat, "ceiling height, bare slab")
    like("sill of the window in the room", home["room"]["window"]["sill"], flat, "study window, sill height")
    like("width of the window in the room", home["room"]["window"]["width"], flat, "study window, width x height")
    like("door of the room", extent(home["doors"]["room"]), flat, "room door, width x height")
    like("entrance door of the flat", extent(home["doors"]["entrance"]), flat, "entrance door, width x height")
    roof = b["groundStorey"] + (b["storeys"] - 1) * b["storey"]
    check(close(roof, b["roof"], 1e-6), f"layout: the roof of the home building is at {b['roof']} m, its storeys add up to {roof}")
    desks = [r["value"] / 1000 for (thing, part), r in dimensions.items() if thing == "Desk" and part.startswith("Height")]
    within("height of the desk", home["furniture"]["desk"]["size"][1], min(desks), max(desks))

    # The building with the antennas.
    b = cell["building"]
    like("storeys of the building with the antennas", b["storeys"], "mid-rise with lift", "storeys")
    like("storey height of the building with the antennas", b["storey"], "mid-rise with lift", "storey height")
    like("ground floor of the building with the antennas", b["groundStorey"], walk_up, "storey height, ground floor with shop and arcade")
    roof = b["groundStorey"] + (b["storeys"] - 1) * b["storey"]
    check(close(roof, b["roof"], 1e-6), f"layout: the roof of the building with the antennas is at {b['roof']} m, its storeys add up to {roof}")
    check(abs(cell["antenna"][1] - b["roof"] - cell["mast"]["antennaCentre"]) < 0.1, "layout: the antenna is not where the mast holds it")
    like("sectors of the base station", len(cell["sectors"]), "sector arrangement", "number of sectors")
    turns = sorted(s["azimuth"] for s in cell["sectors"])
    for a, c in zip(turns, [*turns[1:], turns[0] + 360]):
        within(f"turn from the sector at {a:g} degrees to the next", c - a, 100, 140)
    top = next(r["value"] for r in records["cellular"]["facts"] if r["id"] == "distance-max-dense-urban")
    within("way from the phone to the antenna", math.dist(home["devices"]["phone"]["at"], cell["antenna"]), 0, top)

    # The street, and what lies under it.
    road, hole, pit = street["road"], "telecom handhole and manhole", street["chamber"]
    way = "street, 12 m, in front of the hero building"
    like("width of the street", road["farPavement"][1] - road["pavement"][0], way, "width between road boundaries")
    like("pavement at the home building", extent(road["pavement"]), way, "pavement, each side")
    like("pavement across the street", extent(road["farPavement"]), way, "pavement, each side")
    like("side lane", extent(street["lane"]["carriageway"]), way, "side lane without pavement, wall to wall of the road")
    like("earth over the ducts in the road", -street["ducts"]["top"], "telecom ducts", "cover over duct, roads wider than 8 m")
    like("number of ducts", street["ducts"]["rows"] * street["ducts"]["columns"], "telecom ducts", "bundle in front of the hero building")
    length, depth, width = pit["inner"]
    manhole = [float(v) for v in dimensions[hole, "manhole, inside, length x width x depth"]["value"].split(" x ")]
    for what, value, least in zip(("length", "width", "depth"), (length, width, depth), manhole):
        within(f"{what} of the chamber", value, least, math.inf)
    like("cover of the chamber", pit["cover"]["diameter"], hole, "manhole entrance, diameter")
    length, depth, width = street["handhole"]["inner"]
    small = [float(v) for v in dimensions[hole, "small handhole, inside"]["value"].split(" x ")]
    for what, value, least in zip(("length", "width", "depth"), (length, width, depth), small):
        within(f"{what} of the handhole", value, least, math.inf)

    # The provider's building.
    within("storeys of the exchange", exchange["building"]["storeys"], 2, 7)
    like("height of the equipment room", exchange["hall"]["ceiling"] - exchange["hall"]["floor"], "Equipment room", "clear height", 1 / 1000)

    # Cables: thickness, and no corner tighter than the data sheets allow.
    patch = [dimensions[f"Cat 6 {kind} cable", "Outer diameter"]["value"] / 1000 for kind in ("patch", "installation")]
    flat_cable = "Indoor fibre drop cable, flat, one fibre"
    for name in ("ethernet", "patch"):
        within(f"thickness of the cable {name}", cables[name]["diameter"], min(patch), max(patch))
    within("thickness of the cable fiber-flat", cables["fiber-flat"]["diameter"], 0.0018, 0.0022)
    like("thickness of the cable cell-jumper", cables["cell-jumper"]["diameter"], "cables", "hybrid cable to one radio unit, fibre and power, outer diameter", 1 / 1000)
    least = {
        "ethernet": dimensions["Cat 6 installation cable", "Minimum bend radius, at rest"]["value"],
        "patch": dimensions["Cat 6 installation cable", "Minimum bend radius, at rest"]["value"],
        "fiber-flat": dimensions[flat_cable, "Minimum bend radius, no load"]["value"],
    }
    for name, radius in least.items():
        within(f"tightest corner of the cable {name}", tightest(cables[name]["points"], cables[name]["bend"]), radius / 1000, math.inf, 0.0005)
    return count + check_devices(home, dimensions, within)


def check_devices(home, dimensions, within):
    """The devices have the size of real ones, measured in the model that the site loads."""
    file = "static/assets/models/devices-1k.glb"
    if not check((ROOT / file).exists(), f"{file} is missing"):
        return 0
    boxes = bounds(file)
    before = passed
    sizes = {}
    for (thing, part), r in dimensions.items():
        if isinstance(r["value"], (int, float)) and r["unit"] == "mm":
            sizes.setdefault(thing, {})[part] = r["value"] / 1000
    # part of the model: the devices it may be like, with the names of width, depth and height in their records
    kinds = {
        "monitor": ("Monitor, 27 inch", "Width", "Depth with stand", "Height with stand, highest"),
        "keyboard": ("Keyboard", "Width", "Depth", "Height"),
        "mouse": ("Mouse", "Width", "Length", "Height"),
        "computer": ("Desktop computer, small form factor", "Width", "Depth", "Height"),
        "ont": ("ONT A", "Width", "Depth", "Height"),
        "phone": ("Smartphone, 6.1 inch", "Width", "Height", "Thickness"),
    }
    for name, (thing, *parts) in kinds.items():
        turn = math.radians(home["devices"][name]["turn"])
        got = size([boxes[name]])
        real = [[v[p] for k, v in sizes.items() if k.startswith(thing) and p in v] for p in parts]
        (w0, d0, _), (w1, d1, _) = ([pick(v) for v in real] for pick in (min, max))
        c, s = abs(math.cos(turn)), abs(math.sin(turn))
        # Plugs, feet and rounded corners: a centimetre, and 5 % for the turned box.
        # The terminal is one piece with the plug of its fibre, which stands 41 mm out at the back.
        d1 += 0.041 if name == "ont" else 0
        within(f"width of the {name} in the room", got[0], (w0 * c + d0 * s) * 0.95, w1 * c + d1 * s, 0.012)
        within(f"depth of the {name} in the room", got[2], (w0 * s + d0 * c) * 0.95, w1 * s + d1 * c, 0.012)
        if name == "monitor":
            real[2] += [sizes[thing]["Height with stand, lowest"]]
        within(f"height of the {name}", got[1], min(real[2]), max(real[2]), 0.004)
    return passed - before


def check_records(topic, parts):
    """The raw records and the sources of one part of the tour are complete. Returns the records, and the facts by id."""
    records = {n: load(f"data/raw/{topic}/{n}.json") for n in parts}
    archive = {}
    for n in parts:
        file = f"data/sources/{topic}-{n}.json"
        if not check((ROOT / file).exists(), f"{file} is missing"):
            continue
        for r in _records(load(file)):
            check(r["id"] not in archive, f"{r['id']}: two records of one source")
            archive[r["id"]] = r
            for key in ("title", "publisher", "url", "published", "retrieved", "license", "redistributable", "verifiedBy"):
                check(key in r, f"{r['id']}: no {key}")

    # Every record says what it is, for whom and when, and where it comes from.
    facts = {}
    for n, record in records.items():
        for r in record.get("facts", []):
            check(r["id"] not in facts, f"{r['id']}: two facts with one name")
            facts[r["id"]] = r
            for key in ("quantity", "value", "unit", "status", "period", "population", "source", "reference"):
                check(r.get(key) not in (None, ""), f"{n}.json: {r['id']} has no {key}")
            check(r["source"] in archive, f"{n}.json: {r['id']} has an unknown source {r['source']}")
        for r in record.get("dimensions", []):
            name = f"{n}.json: {r['object']}, {r['part']}"
            check(all(k in r for k in ("value", "unit", "tolerance", "source", "reference")), f"{name}: incomplete")
            if r["value"] is not None:
                check(r["source"] == "modelling-decision" or r["source"] in archive or r["source"] in _all_sources(), f"{name}: unknown source {r['source']}")
        for r in record.get("statements", []):
            check(r["source"] in archive, f"{n}.json: {r['id']} has an unknown source {r['source']}")
    return records, facts


def numbers(facts):
    """The facts that are one number, under the names that the formulas use."""
    found = ((i, re.fullmatch(r"(?:up to )?(\d+(?:\.\d+)?)", str(r["value"]))) for i, r in facts.items())
    return {i.replace("-", "_"): F(m[1]) for i, m in found if m}


def check_figures(part, facts, names):
    """Every figure of one part follows from its formula and names its records and sources. Returns the figures."""
    figures = load(f"src/lib/data/{part}.json")["figures"]
    formulas = load("data/calculations/derivations.json")[part]["figures"]
    shown = load("src/lib/data/sources.json")
    check(set(figures) == set(formulas), f"{part}: derivations and published figures do not cover the same ids")
    for key, formula in formulas.items():
        v = figures[key]
        value = evaluate(formula, names)
        check(close(value, F(str(v["value"])), 1e-8), f"{key}: {formula} = {float(value)}, published {v['value']}. After a change of the layout run build_{part}.py")
        used = {n for n in re.findall(r"[a-z][\w.]*", formula) if "." not in n}
        check({r.replace("-", "_") for r in v["records"]} == used, f"{key}: names other records than the derivation")
        check({facts[r]["source"] for r in v["records"]} <= set(v["sources"]), f"{key}: a source of its records is missing")
        check(set(v["sources"]) <= set(shown), f"{key}: a source is not listed on the site")
        check(bool(v["sources"]) != (v["kind"] == "decision"), f"{key}: only our own decisions have no source")
        check(bool(v["layout"]) or v["kind"] != "decision", f"{key}: does not say where it was decided")
        check(bool(v["date"]), f"{key}: has no date")
        if "part" in v:
            parts = [float(F(str(facts[r]["value"]))) for r in v["records"]]
            check([v["part"], v["whole"]] == parts, f"{key}: its two counts are not those of its records")
        status = {facts[r]["status"] for r in v["records"]}
        kinds = {"measured": ("measured", "count"), "estimate": ("estimate", "forecast"), "published": ("standard", "published", "rule", "planning assumption", "definition")}
        check(v["kind"] not in kinds or all(s.startswith(kinds[v["kind"]]) for s in status), f"{key}: is {v['kind']}, its records are {status}")
    return figures


def check_travel():
    records, facts = check_records("connectivity", CONNECTIVITY)
    # The figures once more, from the formulas in the archive and our own measurements of the layout.
    names = numbers(facts)
    home, cell, cables = (load(f"{LAYOUT}/{n}.json") for n in ("home", "cell", "cables"))
    for i, c in cables.items():
        line = curve(c["points"], c["bend"])
        names[f"cable.{i.replace('-', '_')}"] = F(sum(math.dist(p, q) for p, q in zip(line, line[1:])))
    hubs = {h["city"]: (h["lat"], h["lon"]) for h in load("data/raw/network-hubs.json")}
    earth = float(load("data/processed/facts.json")["measurements"]["earth.radius"]["value"])
    own = {
        "layout.home_storeys": home["building"]["storeys"],
        "layout.home_roof": home["building"]["roof"],
        "layout.ethernet_diameter": cables["ethernet"]["diameter"],
        "layout.antenna_height": cell["antenna"][1],
        "between.phone_antenna": math.dist(home["devices"]["phone"]["at"], cell["antenna"]),
        "between.taipei_los_angeles": kilometres(hubs["Taipei"], hubs["Los Angeles"]) / 6371.0088 * earth,
    }
    names |= {k: F(v) for k, v in own.items()}
    travel = check_figures("travel", facts, names)

    # What the sentences say, checked against the numbers rather than against themselves.
    stated = {"networks": 80_000, "network-holders": 83_000, "exchange-points": 900, "exchange-records": 1300, "carriers": 10_200, "licences-5g": 68_000, "licences-4g": 60_000}
    for key, want in stated.items():
        check(round(travel[key]["value"], travel[key]["digits"]) == want, f"text: {key} is printed as {round(travel[key]['value'], travel[key]['digits'])}, not {want}")
    check(travel["carriers"]["value"] * 2 < travel["networks"]["value"], "text: most networks are no Internet service providers")
    check(travel["way-time"]["value"] < 1, "text: less than a millionth of a second")
    check(names["fixed_total"] == sum(names[f"fixed_{k}"] for k in ("fttx", "cable", "adsl", "leased")), "text: the kinds of line add up to all of them")
    radio, fibre, copper = (int(v) for v in re.findall(r"\d+", facts["backhaul-global-2025"]["value"]))
    check(radio + fibre + copper == 100 and max(abs(radio - 50), abs(fibre - 50)) <= 3, "text: about half radio and half fibre outside North East Asia")
    return len(travel) + check_layout(records)


# ── Beneath the ocean, beyond the reach of cables ────────────────────────────

# The calculated figures once more, from the figures that they are made of.
PANEL = {
    "ocean": {
        "longest-way": "trunk + branch",
        "pair-capacity": "wavelengths * wavelength_rate / 1000",
        "pair-terabytes": "pair_capacity / 8",
        "glass-speed": "vacuum / group_index",
        "time": "1000 * example / round_speed",
        "time-data-sheet": "1000 * example / glass_speed",
        "time-back": "2 * time",
        "trips": "length_elsewhere / equator",
        "trips-reported": "length / equator",
        "map-share": "100 * map_length / length",
        "record-over-equator": "100 * (record / equator - 1)",
    },
    "remote": {
        "altitude": "35000 * 3048 / 10000",
        "high-time": "1000 * high_way * 1000 / 299792458",
        "low-time": "1000 * low_way * 1000 / 299792458",
        "way-ratio": "high_way / low_way",
        **{f"share-{n}": f"capacity / {n}" for n in (1, 10, 50, 100, 200)},
    },
}
KINDS = {"measured", "published", "advertised", "calculation", "decision"}


def check_panel(part):
    """The figures of the notes on Part 05 or 06: where they come from, and the calculated ones once more."""
    sys.path.insert(0, str(ROOT / "scripts/data"))
    from figures import Book, numbers_in

    book, figures = Book(part), load(f"src/lib/data/{part}.json")["figures"]
    known, shown = _all_sources(), load("src/lib/data/sources.json")
    for p in sorted((ROOT / "data/sources").glob(f"{part}-*.json")):
        known |= {r["id"] for r in _records(json.loads(p.read_text()))}
    for i, r in book.facts.items():
        check(r.get("quantity"), f"{part}: {i} does not say what it is")
        for source in (one for s in book.sources(i) for one in re.split(r",\s*", s)):
            check(source in known, f"{part}: {i} has an unknown source {source}")
    for key, v in figures.items():
        check(v["kind"] in KINDS and v["date"], f"{part}: {key} has no kind or no date")
        check(set(v["sources"]) <= set(shown), f"{part}: a source of {key} is not listed on the site")
        check({s for r in v["records"] for s in book.sources(r) if s in shown} <= set(v["sources"]), f"{part}: {key} leaves out a source of its records")
        check(v["sources"] or v["kind"] in ("calculation", "decision"), f"{part}: {key} is {v['kind']} and has no source")
        if v["kind"] in ("measured", "published", "advertised") and len(v["records"]) == 1:
            stated = numbers_in(book.record(v["records"][0])["value"])
            check(any(close(n * F(str(f)), F(str(v["value"])), 1e-9) for n in stated for f in (1, v["scale"], 1 / F(str(v["scale"])))), f"{part}: the record of {key} does not say {v['value']}")
    values = {k.replace("-", "_"): F(str(v["value"])) for k, v in figures.items()}
    for key, formula in PANEL[part].items():
        value = evaluate(formula, values)
        if key == "trips":
            value = F(math.floor(value))
        check(close(value, F(str(figures[key]["value"])), 1e-6), f"{part}: {key}: {formula} = {float(value)}, published {figures[key]['value']}. Run build_{part}.py")
    return len(figures)


def _all_sources():
    return {s["id"] for s in load("data/sources/manifest.json")["sources"]}


# ── Shipped assets ───────────────────────────────────────────────────────────


def kilometres(a, b):
    """Great-circle distance between two [latitude, longitude] pairs in degrees."""
    (p, l), (q, m) = ([math.radians(v) for v in x] for x in (a, b))
    h = math.sin((q - p) / 2) ** 2 + math.cos(p) * math.cos(q) * math.sin((m - l) / 2) ** 2
    return 2 * 6371.0088 * math.asin(min(1, math.sqrt(h)))


def decoded(leg, per=1000):
    """A line of the globe: parts of a degree, the first point in full and then the steps."""
    out, lat, lon = [], 0, 0
    for i in range(0, len(leg), 2):
        lat, lon = lat + leg[i], lon + leg[i + 1]
        out.append((lat / per, (lon / per + 180) % 360 - 180))
    return out


# Files beside the lists of cables that hold something else.
NO_CABLE_LISTS = {"merge.json", "route-names.json", "routes-sources.json"}


def cable_records(folder):
    """All records of cables by name. Any other file that is no list of cables is an error."""
    raw = {}
    for path in sorted(folder.glob("*.json")):
        if path.name in NO_CABLE_LISTS:
            continue
        try:
            rows = json.loads(path.read_text())
        except ValueError as error:
            check(False, f"{path.name}: not readable as JSON: {error}")
            continue
        sound = isinstance(rows, list) and all(isinstance(r, dict) and r.get("name") and isinstance(r.get("landings"), list) for r in rows)
        if check(sound, f"{path.name}: not a list of cables with a name and landing points"):
            for r in rows:
                raw.setdefault(r["name"], r)
    return raw


def beside(point, a, b):
    """Kilometres from a point to the great circle between two others, all in degrees."""
    ball = lambda p: (math.cos(math.radians(p[0])) * math.cos(math.radians(p[1])), math.cos(math.radians(p[0])) * math.sin(math.radians(p[1])), math.sin(math.radians(p[0])))
    x, u, v = ball(point), ball(a), ball(b)
    cross = lambda p, q: (p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0])
    dot = lambda p, q: sum(i * j for i, j in zip(p, q))
    n = cross(u, v)
    size = math.sqrt(dot(n, n))
    if size > 1e-12 and dot(cross(n, u), x) > 0 and dot(cross(v, n), x) > 0:
        return 6371.0088 * abs(math.asin(dot(n, x) / size))
    return 6371.0088 * min(math.dist(x, u), math.dist(x, v))


REVEAL = ("west-pacific", "trans-pacific", "asia", "indian-ocean", "europe-africa", "trans-atlantic", "americas", "oceania")


def check_network():
    """Every collected cable is on the globe, with all its landing points, where they are said to be."""
    net, details, facts = (load(f"src/lib/data/{n}.json") for n in ("network", "cables", "cable-facts"))
    records, raw = load("data/processed/cables-merged.json"), set()
    decided = load("data/raw/cables/merge.json")
    other = {"merge.json", "route-names.json", "routes-sources.json", "ids.json", "unconfirmed.json"}
    for path in sorted((ROOT / "data/raw/cables").glob("*.json")):
        if path.name not in other:
            raw |= {(r["name"], path.stem) for r in json.loads(path.read_text()) if r["status"] == "in service" or r.get("partOf")}
    merged = {(r["name"], r["regions"][0]) for r in records}
    report = load("data/processed/cable-merge.json")
    # "MAREA (americas)" is the record of that name in that file.
    joined = {(n.rpartition(" (")[0], n.rpartition(" (")[2][:-1]) for e in report["merged"] for n in e["records"]}
    joined |= {(e["cable"], e["region"]) for e in report["dropped"]}
    check(raw <= merged | joined, f"collected but not merged; run merge_cables.py: {sorted(raw - merged - joined)[:5]}")
    check(all(e.get("why") for k in ("same", "different", "samePoint", "apart", "correct", "drop") for e in decided[k]), "merge.json: a decision without a reason")

    # Sections that are not in service have records of their own and are shown with the cable they belong to.
    apart = [r for r in records if r.get("partOf")]
    records = [r for r in records if not r.get("partOf")]
    check(len(net["cables"]) == len(details) == len(records) == facts["cables"], "the records, the lines and the details are of different cables")
    ids = [c["id"] for c in net["cables"]]
    check(len(ids) == len(set(ids)), "two cables have the same id")
    order = [e["id"] for e in load("data/raw/cables/ids.json")]
    check([i for i in order if i in ids] == ids, "the cables are not in the order of ids.json")
    by_id = {r["id"]: r for r in records}
    points, unknown = {}, 0
    for c, d in zip(net["cables"], details):
        who = f"cable {c['id']}"
        check(d["name"].startswith(c["name"][:4]), f"{who}: its details are those of {d['name']}")
        check(str(d["source"]).startswith("http"), f"{who}: no source")
        record = by_id.get(c["id"])
        if not check(record is not None and record["name"] == d["name"], f"{who}: not in the records"):
            continue
        # A year is either known to the source or shown as unknown, never guessed.
        stated = record["readyForService"]
        if stated == "unknown":
            unknown += 1
            check(c["year"] is None and d["since"] is None, f"{who}: shows a year, but its record has none")
        else:
            check(c["year"] == int(stated[:4]) and d["since"] == stated[:7], f"{who}: in service since {d['since']}, its record says {stated}")
            check(1985 <= c["year"] <= 2026, f"{who}: in service in {c['year']}")
        check(d["confidence"] in ("high", "medium", "low"), f"{who}: confidence {d['confidence']}")
        check(d["status"] == record["status"] in ("in service", "under construction", "planned", "retired", "unknown"), f"{who}: status {d['status']}")
        check(d["region"] in REVEAL, f"{who}: appears in {d['region']}")
        # A published length is copied and the drawn one measured; neither stands in for the other.
        check(d["lengthKm"] == record.get("lengthKm"), f"{who}: published length {d['lengthKm']}, its record says {record.get('lengthKm')}")
        check(d["countries"] == sorted(set(d["countries"])) and d["territories"] == sorted(set(d["territories"])), f"{who}: a country twice")
        check(not set(d["countries"]) & set(d["territories"]) and d["countries"] + d["territories"], f"{who}: countries {d['countries']}, territories {d['territories']}")
        check(all(re.fullmatch("[A-Z]{2}", x) for x in d["countries"] + d["territories"]), f"{who}: not a country code")
        places = [[p["place"], round(p["lat"], 4), round(p["lon"], 4), p["precision"]] for p in record["landings"] if p.get("state") != "planned"]
        # The page lists them in the order in which one meets them along the cable.
        check(sorted(d["landings"]) == sorted(places), f"{who}: other landing points than its record")
        check(len(places) >= 2, f"{who}: fewer than two landing points")
        lines = [decoded(leg, c.get("per", 1000)) for leg in c["legs"]]
        check(bool(lines) and all(len(p) >= 2 for p in lines), f"{who}: a part without a line")
        drawn = sum(kilometres(p, q) for line in lines for p, q in zip(line, line[1:]))
        check(abs(drawn - d["drawnKm"]) < max(3, 0.01 * drawn), f"{who}: drawn {drawn:.0f} km long, the details say {d['drawnKm']}")
        sections = d.get("sections", [])
        named = sorted(n for s in sections for n in s.get("legs", []))
        check(named in ([], list(range(len(lines)))), f"{who}: its sections do not cover its legs")
        waiting = {r["section"]: r["status"] for r in apart if r["partOf"] == record["name"]}
        check({s["id"]: s["status"] for s in sections if s["id"] in waiting} == waiting, f"{who}: sections {waiting} are not told")
        planned = sum(p.get("state") == "planned" for r in (record, *(r for r in apart if r["partOf"] == record["name"])) for p in r["landings"])
        check(sum(p[4] == "planned" for s in sections for p in s.get("landings", [])) == planned, f"{who}: {planned} landings are planned, other ones are told")
        for s in sections:
            check(bool(s["legs"]) == ("lines" not in s) == (s["status"] == "in service"), f"{who}: {s['name']} is {s['status']} and drawn otherwise")
            shore = [p for line in s.get("lines", []) for q in (decoded(line),) for p in (q[0], q[-1])]
            for place, lat, lon, _, state in s.get("landings", []):
                check(state in ("landed", "planned"), f"{who}: {place} is {state}")
                check(min(kilometres((lat, lon), p) for p in shore) < 0.5, f"{who}: no line of {s['name']} reaches {place}")
        ends = [p for line in lines for p in (line[0], line[-1])]
        for place, lat, lon, precision in d["landings"]:
            check(precision in ("station", "beach", "town"), f"{who}: {place} is known by {precision}")
            check(-90 <= lat <= 90 and -180 <= lon <= 180, f"{who}: {place} is not on Earth")
            points[lat, lon] = points.get((lat, lon)) or precision != "town"
            gap = min((kilometres((lat, lon), e) for e in ends), default=math.inf)
            check(gap < 0.5, f"{who}: no line reaches {place}, the nearest ends {gap:.0f} km away")
        # The parts hang together: a spur begins on another line of the same cable.
        for line in lines[len(lines) - c.get("spurs", 0):] if c.get("spurs") else []:
            near = min(beside(line[0], p, q) for other_line in lines if other_line is not line for p, q in zip(other_line, other_line[1:]))
            check(near < 2, f"{who}: a branch begins {near:.0f} km from the line it leaves")
    # The builder compares every line with the coast. Some kilometres remain in harbours and at towns behind the shore.
    for e in load("data/processed/cable-report.json"):
        dry = re.fullmatch(r"(\d+) km over land", e["problem"])
        check("no sea route" not in e["problem"] and (not dry or int(dry[1]) < 10), f"cable {e['cable']}: {e['problem']}")
    # What the notes say about all of them.
    check(facts["landings"] == len(points) and facts["landingsExact"] == sum(points.values()), "the number of landing points is not that of the details")
    check(facts["yearUnknown"] == unknown, "the number of cables without a year is wrong")
    drawn = sum(d["drawnKm"] for d in details)
    check(abs(drawn / facts["km"] - 1) < 0.001, f"the cables are {drawn} km long together, the notes say {facts['km']}")
    check(abs(sum(facts["chartedKm"].values()) / facts["km"] - facts["charted"]) < 0.001, "the charted share is not the sum of its sources")
    sources = load("data/raw/cables/routes-sources.json")["sources"]
    check(set(facts["chartedKm"]) <= {s["id"] for s in sources if s["derivedDataMayBeRedistributed"]}, "a chart is used that may not be passed on")
    offered = load("static/assets/cables/openstreetmap.geojson")
    check("ODbL" in offered["license"] and len(offered["features"]) > 0, "the changed data of OpenStreetMap are not offered")
    return len(net["cables"]), len(net["hubs"])


def bounds(path):
    """Extent in metres of every named object in a binary glTF file, from its header alone."""
    data = (ROOT / path).read_bytes()
    g = json.loads(data[20 : 20 + struct.unpack("<I", data[12:16])[0]])
    scale = {5120: 1 / 127, 5121: 1 / 255, 5122: 1 / 32767, 5123: 1 / 65535, 5126: 1.0}
    out = {}

    def visit(index, place, name):
        node = g["nodes"][index]
        name = name or node.get("name")
        s, t = node.get("scale", [1, 1, 1]), node.get("translation", [0, 0, 0])
        if node.get("rotation", [0, 0, 0, 1]) != [0, 0, 0, 1] or "matrix" in node:
            raise ValueError(f"{path}: {name} is rotated")
        here = lambda p, outer=place: outer([p[i] * s[i] + t[i] for i in range(3)])
        if "mesh" in node:
            box = out.setdefault(name, [[math.inf] * 3, [-math.inf] * 3])
            for prim in g["meshes"][node["mesh"]]["primitives"]:
                a = g["accessors"][prim["attributes"]["POSITION"]]
                k = scale[a["componentType"]] if a.get("normalized") else 1
                for corner in (a["min"], a["max"]):
                    p = here([v * k for v in corner])
                    box[0] = [min(x, y) for x, y in zip(box[0], p)]
                    box[1] = [max(x, y) for x, y in zip(box[1], p)]
        for child in node.get("children", []):
            visit(child, here, name)

    for root in g["scenes"][g.get("scene", 0)]["nodes"]:
        visit(root, lambda p: p, None)
    return out


def size(boxes):
    """Outer dimensions of several parts together."""
    return [max(b[1][i] for b in boxes) - min(b[0][i] for b in boxes) for i in range(3)]


def check_models(facts):
    """The models have the published dimensions, to within half a millimetre or 0.1 %."""
    m = {k: float(v["value"]) for k, v in facts["measurements"].items()}
    models = "static/assets/models"

    def compare(name, got, want):
        for a, b in zip(sorted(got), sorted(want)):
            check(abs(a - b) < max(0.0005, b * 0.001), f"{name}: measures {a:.4f} m, published {b:.4f} m")

    for file in ("hdd-2k", "hdd-1k"):
        parts = bounds(f"{models}/{file}.glb")
        for level in ("hdd-mid-", "hdd-"):
            own = [b for n, b in parts.items() if n.startswith(level) and (level == "hdd-mid-" or "mid" not in n)]
            compare(f"{file} {level}*", size(own), [m["hdd.height"], m["hdd.width"], m["hdd.depth"]])
    references = bounds(f"{models}/references.glb")
    for name, key in (("person", "person.height"), ("building", "building.height"), ("tower", "taipei101.height")):
        compare(name, [size([references[name]])[1]], [m[key]])
    compare("airliner", [size([references["airliner"]])[0]], [m["airliner.length"]])


# Bytes. Each of these files is loaded with the scene that needs it, while the scene before plays.
# What a visitor downloads before the first view is measured by measure_load.mjs.
BUDGET = {"textures": 1_200_000, "models": 2_750_000}
LARGE = 3_500_000


def check_files():
    for folder, most in BUDGET.items():
        for f in (ROOT / "static/assets" / folder).iterdir():
            limit = LARGE if folder == "models" and f.stem.endswith("-2k") else most
            check(f.stat().st_size <= limit, f"{f.name}: {f.stat().st_size:,} bytes is over the limit of {limit:,}")


def check_people():
    """The points for the people of the world: the shipped file is the one described, and ITU's totals hold."""
    told, itu = load("data/processed/space/people.json"), load("data/raw/space/traffic.json")["offline"]
    data = (ROOT / "static/data/space/people.bin").read_bytes()
    check(len(data) == told["file"]["bytes"] and hashlib.sha256(data).hexdigest() == told["file"]["sha256"], "people.bin is not the file of people.json. Run build_people.py")
    check(told["offline"] == itu["worldOfflineMillionCalculated"], "people: the points offline are not ITU's total")
    for row in told["regionsOfItu"]:
        of = itu["regions"].get(row["region"])
        check(not of or row["pointsOffline"] == of["offlineMillionCalculated"] and abs(row["pointsOnline"] - of["onlineMillion"]) < 1, f"people: {row['region']} has other numbers than ITU")
    check(sum(e["points"] for e in told["economies"]) == told["count"], "people: the points of the countries do not add up")
    check(told["checks"]["pointsInTheSea"] == 0, "people: a point in the sea")
    return told["count"]


def check_delhi():
    """The built-up land around Delhi: the shipped cells are those that were counted, and all users stand on them or at the middle."""
    told, drawn = load("data/processed/space/delhi.json"), load("src/lib/space/layout/delhi.json")
    rows, users = drawn["rows"], [tuple(map(float, u.split())) for u in drawn["users"]]
    check(told["cells"] == sum(c != "." for row in rows for c in row) and told["users"] == len(users), "delhi.json is not the file that was counted. Run build_delhi.py")
    check(all(len(row) == len(rows) for row in rows), "delhi: the cells are not a square")
    half, cell = len(rows) / 2, drawn["cellKm"]
    # A user at the edge of a cell may be rounded into the next one.
    near = lambda v: {int(v / cell + half + d) for d in (-0.03, 0.03)}
    check(all(any(rows[r][c] != "." for r in near(-north) for c in near(east)) for east, north in users[1:]), "delhi: a user in the open country")
    check(told["input"]["sha256"] in json.dumps(load("data/sources/space-people.json")), "delhi: made from another file than the source says")


def main():
    facts = load("data/processed/facts.json")
    parts = {"sources": lambda: check_sources(facts), "facts": lambda: check_arithmetic(facts), "mix": check_mix, "users": check_users, "travel": check_travel, "ocean": lambda: check_panel("ocean"), "remote": lambda: check_panel("remote"), "network": check_network, "people": check_people, "delhi": check_delhi, "part08": lambda: check_part08_sources(facts)}
    if sys.argv[1:]:
        for name in sys.argv[1:]:
            parts[name]()
        print(f"{passed} checks passed in {', '.join(sys.argv[1:])}")
        return finish()
    sources = check_sources(facts)
    check_arithmetic(facts)
    shares = check_mix() + check_users()
    travel = check_travel()
    panel = check_panel("ocean") + check_panel("remote")
    cables, hubs = check_network()
    people = check_people()
    check_delhi()
    part08 = check_part08_sources(facts)
    check_models(facts)
    check_files()
    print(f"{passed} checks passed: {sources} sources, {len(facts['measurements'])} measurements, "
          f"{len(facts['derived'])} derived values, {shares} shares, {travel} figures and dimensions of the neighbourhood, {panel} figures of the ocean and of places without cables, {cables} cables, {hubs} hubs, {people:,} points for people, {part08} Part 08 source records")
    finish()


def finish():
    if problems:
        print(f"\n{len(problems)} problems:", *problems, sep="\n  ")
        sys.exit(1)


if __name__ == "__main__":
    main()
