"""Web fonts for the Chinese and Japanese pages: subsets of Noto in static/fonts/<code>/.

Each locale gets a serif for captions and headings, a static instance of weight 400, and a sans for
the interface, variable in weight from 400 to 700. Both keep only the characters that the page in
that locale can show (scripts/assets/locale_text.mjs) and leave out U+0000–024F, which Inter and
Frank Ruhl Libre cover, so Latin letters fall through to them. Japanese also keeps all of kana, CJK
punctuation and the full-width forms. All OpenType layout features stay, and names go but
copyright, licence and family.

A locale is cut in two when its sans would exceed 600 KB: <role>-core.woff2 with the characters of
the interface, the narrative and Intl, and <role>-panel.woff2 with those that occur only in the
notes (info*.ts), which a visitor downloads only when the notes panel shows them.

Writes static/fonts/<code>/*.woff2, static/fonts/<code>/fonts.css (one @font-face per file with the
exact unicode-range, and the --serif, --sans and --mono of the locale) and the licence of each family
to scripts/assets/licenses/. The target `names` writes src/lib/ui/fonts/languages-*.woff2: the sans,
static at 400, with only the letters of the language names in the language menu, which every page
shows; it prints their unicode-range for src/lib/ui/fonts.css. Run build_licenses.mjs afterwards.

The sources come from google/fonts at the commit below and must match their SHA-256. They are cached
in data/raw/cache/fonts/, about 52 MB. Needs node on the PATH.

Run:  .venv/bin/python scripts/assets/subset_fonts.py              names, and locales with catalogs
      .venv/bin/python scripts/assets/subset_fonts.py ja           only these
      .venv/bin/python scripts/assets/subset_fonts.py names        only the language names
"""

import hashlib
import io
import json
import pathlib
import subprocess
import sys
import unicodedata
import urllib.parse
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = pathlib.Path(__file__).resolve().parents[2]
CACHE = ROOT / "data/raw/cache/fonts"
OUT = ROOT / "static/fonts"
NAMES_OUT = ROOT / "src/lib/ui/fonts"
LICENSES = ROOT / "scripts/assets/licenses"
CATALOGS = ROOT / "src/lib/i18n/locales"

COMMIT = "214da10a99e5a6d390cb7465c4bd217f4d3f41ce"  # google/fonts main on 2026-12-16
RAW = f"https://raw.githubusercontent.com/google/fonts/{COMMIT}/ofl/"
AGENT = "internet-research/1.0"

# Family: folder in ofl/, font file, SHA-256 of the font, SHA-256 of its OFL.txt.
FAMILIES = {
    "Noto Serif TC": (
        "notoseriftc",
        "NotoSerifTC[wght].ttf",
        "0077e18f57c6908f4a000969880940bdb0dad057c0e8d98b49dc364c3d1b09c6",
        "5e0da210fb04058a8c0087985d2d456b931c2579811a49655721d3cf0c36b6d6",
    ),
    "Noto Sans TC": (
        "notosanstc",
        "NotoSansTC[wght].ttf",
        "864727d210d54f2537bbe23b3a839436c3992af72de9322af5270897246bd44f",
        "1c05c68c34f9708415aada51f17e1b0092d2cea709bf4a94cd38114f9e73d7d9",
    ),
    "Noto Serif JP": (
        "notoserifjp",
        "NotoSerifJP[wght].ttf",
        "2fd527ba12b6a44ec30d796d633360da0aeba6c5d4af1304ce12bb4dc15a7dfc",
        "5e0da210fb04058a8c0087985d2d456b931c2579811a49655721d3cf0c36b6d6",
    ),
    "Noto Sans JP": (
        "notosansjp",
        "NotoSansJP[wght].ttf",
        "c2f3b4d463500a2ddcd3849cded1fceeb9fd6d1c32e6cbecd568453ba50fc68f",
        "1c05c68c34f9708415aada51f17e1b0092d2cea709bf4a94cd38114f9e73d7d9",
    ),
}

# Role (and file name) to family. They become --serif and --sans of the locale.
LOCALES = {
    "zh-Hant": {"serif": "Noto Serif TC", "sans": "Noto Sans TC"},
    "ja": {"serif": "Noto Serif JP", "sans": "Noto Sans JP"},
}
# Blocks kept whole, whatever the text uses.
BLOCKS = {
    "ja": [
        (0x3000, 0x303F),  # CJK symbols and punctuation
        (0x3040, 0x309F),  # Hiragana
        (0x30A0, 0x30FF),  # Katakana, with ー
        (0xFF00, 0xFFEF),  # half-width and full-width forms
    ],
}
SPLIT_BYTES = 600_000  # a locale is cut into core and panel when its sans is larger than this
STATIC_GAIN = 0.85  # two static sans (400, 600) replace the variable one only below this share of it

# The language menu: file, family, and the text it has to show.
LANGUAGE_NAMES = [
    ("languages-tc.woff2", "Noto Sans TC", "繁體中文 語言"),
    ("languages-jp.woff2", "Noto Sans JP", "日本語 言語"),
]

LATIN = 0x024F  # U+0000–024F stay with Inter and Frank Ruhl Libre
REGULAR = {"wght": 400}
VARIABLE = {"wght": (400, 400, 700)}
NAMES = [0, 1, 2, 13, 14]  # copyright, family, subfamily, licence, licence URL


def fetch(folder, file, sha256):
    """A file of google/fonts at COMMIT, from the cache or downloaded, checked against its hash."""
    path = CACHE / folder / file
    if path.exists():
        data = path.read_bytes()
    else:
        url = RAW + folder + "/" + urllib.parse.quote(file)
        print(f"downloading {url}", flush=True)
        request = urllib.request.Request(url, headers={"User-Agent": AGENT})
        with urllib.request.urlopen(request, timeout=300) as r:
            data = r.read()
    if hashlib.sha256(data).hexdigest() != sha256:
        sys.exit(f"{folder}/{file} does not match its SHA-256; delete {path} and run again")
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_name(path.name + ".part")
        part.write_bytes(data)
        part.rename(path)
    return data


def characters(code):
    """Code points outside Latin that the page can show: (core, panel)."""
    run = subprocess.run(
        ["node", "scripts/assets/locale_text.mjs", code, "--json"],
        cwd=ROOT,
        capture_output=True,
        encoding="utf-8",
        check=True,
    )
    parts = json.loads(run.stdout)
    return tuple({ord(c) for c in parts[k] if ord(c) > LATIN} for k in ("core", "panel"))


def normalised(unicodes, cmap):
    """`unicodes` with what HarfBuzz may turn them into before it looks up glyphs.

    It decomposes canonically and composes again where the font has the result, as か and ゙ to が.
    Both sides must be in the subset, or it shapes otherwise than its source.
    """
    out = set(unicodes)
    for c in unicodes:
        out |= {ord(x) for x in unicodedata.normalize("NFD", chr(c))}
    for c in cmap:
        parts = unicodedata.normalize("NFD", chr(c))
        if c > LATIN and len(parts) > 1 and all(ord(x) in out for x in parts):
            out.add(c)
    return {c for c in out if c > LATIN}


def cut(font, unicodes, names=NAMES):
    """Subsets in place: these code points, every layout feature, few names.

    The sources carry no hinting: no fpgm, no cvt, no glyph programs, only the six-byte prep of
    Google Fonts that turns on dropout control. It stays, so the subsets rasterise like the sources;
    without it FreeType takes a font for unhinted and applies its autohinter."""
    o = subset.Options()
    o.layout_features = ["*"]
    o.hinting = True
    o.name_IDs = names
    o.name_languages = [0x409]
    o.name_legacy = False
    s = subset.Subsetter(o)
    s.populate(unicodes=unicodes)
    s.subset(font)


def load(data):
    return TTFont(io.BytesIO(data), recalcTimestamp=False)


def save(font, flavor=None):
    font.flavor = flavor
    buf = io.BytesIO()
    font.save(buf)
    return buf.getvalue()


def source(family):
    """The source font and the code points it covers."""
    folder, file, sha, _ = FAMILIES[family]
    font = load(fetch(folder, file, sha))
    return font, set(font.getBestCmap())


def prepare(font, unicodes):
    """The source cut to `unicodes` but still variable, the start of every file of this family."""
    cut(font, unicodes & set(font.getBestCmap()), names=["*"])
    return save(font)


def build(prepared, family, unicodes, axes):
    """A WOFF2 of `family` with those of `unicodes` that it has, instanced at `axes`."""
    font = load(prepared)
    unicodes = unicodes & set(font.getBestCmap())
    if not unicodes:
        return None
    cut(font, unicodes, names=["*"])
    font = instancer.instantiateVariableFont(font, axes)
    font = load(save(font))  # a round trip, or the subsetter misses glyphs that lost their deltas
    if "fvar" not in font:
        del font["STAT"]  # axis names, of no use in a static font
    name = font["name"]
    name.removeNames(nameID=16)
    name.removeNames(nameID=17)
    name.setName(family, 1, 3, 1, 0x409)  # the default was Thin or ExtraLight
    name.setName("Regular", 2, 3, 1, 0x409)
    font["OS/2"].usWeightClass = 400
    cut(font, unicodes)
    data = save(font, "woff2")
    return {"data": data, "unicodes": sorted(font.getBestCmap()), "glyphs": len(font.getGlyphOrder())}


def ranges(codes):
    """unicode-range of sorted code points, consecutive ones joined."""
    out, start = [], None
    for i, c in enumerate(codes):
        if start is None:
            start = c
        if i + 1 == len(codes) or codes[i + 1] != c + 1:
            out.append(f"U+{start:04X}" if start == c else f"U+{start:04X}-{c:04X}")
            start = None
    return ", ".join(out)


def css(code, faces, roles):
    families = " and ".join(dict.fromkeys(f["family"] for f in faces))
    lines = [
        f"/* {families}: subsets made by scripts/assets/subset_fonts.py from google/fonts",
        f"   {COMMIT}. SIL Open Font License 1.1, text in /licenses.txt. */",
    ]
    for f in faces:
        lines += [
            "@font-face {",
            f"\tfont-family: '{f['family']}';",
            f"\tfont-weight: {f['weight']};",
            "\tfont-display: swap;",
            f"\tsrc: url('{f['file']}') format('woff2');",
            f"\tunicode-range: {ranges(f['unicodes'])};",
            "}",
        ]
    serif, sans = roles["serif"], roles["sans"]
    lines += [
        f":root:lang({code}) {{",
        f"\t--serif: '{serif}', 'Frank Ruhl Libre', 'Times New Roman', serif;",
        f"\t--sans: '{sans}', 'Inter', system-ui, sans-serif;",
        f"\t--mono: 'IBM Plex Mono', '{sans}', ui-monospace, monospace;",
        "}",
    ]
    return "\n".join(lines) + "\n"


def write_license(family):
    folder, _, _, sha = FAMILIES[family]
    text = fetch(folder, "OFL.txt", sha)
    (LICENSES / (family.lower().replace(" ", "-") + ".txt")).write_bytes(text)


def locale(code):
    """Writes the fonts of one locale; returns rows for the table and notes."""
    text_core, text_panel = characters(code)
    blocks = {c for first, last in BLOCKS.get(code, []) for c in range(first, last + 1)}
    roles = LOCALES[code]
    notes = []
    prepared, sets = {}, {}
    for family in dict.fromkeys(roles.values()):
        font, cmap = source(family)
        core = normalised(text_core | blocks, cmap)
        panel = normalised(text_core | blocks | text_panel, cmap) - core
        sets[family] = core, panel
        copyright = font["name"].getDebugName(0)
        prepared[family] = prepare(font, core | panel)
        every = text_core | text_panel
        missing = sorted(c for c in every - cmap if unicodedata.category(chr(c)) != "Cf")
        if missing:
            notes.append(f"{code}: {family} lacks " + " ".join(f"U+{c:04X} {chr(c)}" for c in missing))
        notes.append(f"{code}: {family}: {copyright}")

    sans = roles["sans"]
    every = set().union(*sets[sans])
    variable = build(prepared[sans], sans, every, VARIABLE)
    statics = [build(prepared[sans], sans, every, {"wght": w}) for w in (400, 600)]
    var_bytes, static_bytes = len(variable["data"]), sum(len(s["data"]) for s in statics)
    use_static = static_bytes < STATIC_GAIN * var_bytes
    notes.append(
        f"{code}: sans variable 400–700 {var_bytes:,} B, static 400 + 600 {static_bytes:,} B"
        f" -> {'static' if use_static else 'variable'}"
    )
    split = (static_bytes if use_static else var_bytes) > SPLIT_BYTES

    faces = []
    for role, family in roles.items():
        core, panel = sets[family]
        every = core | panel
        parts = [("-core", core), ("-panel", panel)] if split else [("", every)]
        if role != "sans":
            kinds = [("", "400", REGULAR)]
        elif use_static:
            kinds = [(f"-{w}", str(w), {"wght": w}) for w in (400, 600)]
        else:
            kinds = [("", "400 700", VARIABLE)]
        for suffix, weight, axes in kinds:
            if split:
                whole = build(prepared[family], family, every, axes)
                size = len(whole["data"])
                notes.append(f"{code}: {role}{suffix} unsplit {size:,} B, {whole['glyphs']} glyphs")
            for part, chars in parts:
                built = build(prepared[family], family, chars, axes)
                if built:
                    file = f"{role}{suffix}{part}.woff2"
                    faces.append({"file": file, "family": family, "weight": weight, **built})

    folder = OUT / code
    folder.mkdir(parents=True, exist_ok=True)
    for old in [*folder.glob("*.woff2"), folder / "fonts.css"]:
        old.unlink(missing_ok=True)
    for f in faces:
        (folder / f["file"]).write_bytes(f["data"])
    (folder / "fonts.css").write_text(css(code, faces, roles), encoding="utf-8")
    for family in dict.fromkeys(roles.values()):
        write_license(family)
    rows = [(code, f["file"], f["family"], f["glyphs"], len(f["unicodes"]), len(f["data"])) for f in faces]
    return rows, notes


def language_names():
    """The language menu: a few letters of the sans for each language that needs them."""
    rows, notes = [], []
    NAMES_OUT.mkdir(parents=True, exist_ok=True)
    for file, family, text in LANGUAGE_NAMES:
        font, cmap = source(family)
        unicodes = normalised({ord(c) for c in text if ord(c) > LATIN}, cmap)
        lacking = sorted(unicodes - cmap)
        if lacking:
            notes.append(f"names: {family} lacks " + " ".join(f"U+{c:04X}" for c in lacking))
        built = build(prepare(font, unicodes), family, unicodes, REGULAR)
        (NAMES_OUT / file).write_bytes(built["data"])
        write_license(family)
        rows.append(("names", file, family, built["glyphs"], len(built["unicodes"]), len(built["data"])))
        notes.append(f"names: {file} unicode-range: {ranges(built['unicodes'])};")
    return rows, notes


def main():
    codes = sys.argv[1:] or ["names", *LOCALES]
    rows, notes = [], []
    for code in codes:
        catalog = CATALOGS / code
        if code == "names":
            print("names ...", flush=True)
            r, n = language_names()
        elif code not in LOCALES:
            sys.exit(f"no fonts defined for {code}; known: names {' '.join(LOCALES)}")
        elif not catalog.is_dir() or not any(p.is_file() for p in catalog.rglob("*")):
            print(f"{code}: no catalog files in {catalog.relative_to(ROOT)}, skipped")
            continue
        else:
            print(f"{code} ...", flush=True)
            r, n = locale(code)
        rows += r
        notes += n
    print(f"\n{'locale':8} {'file':22} {'family':16} {'glyphs':>7} {'chars':>6} {'bytes':>10}")
    for code, file, family, glyphs, chars, size in rows:
        print(f"{code:8} {file:22} {family:16} {glyphs:7} {chars:6} {size:10,}")
    print("\n" + "\n".join(notes))


if __name__ == "__main__":
    main()
