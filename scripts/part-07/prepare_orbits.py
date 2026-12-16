"""Turns the catalogue into the two files that the browser loads.

SGP4 gives the position of every satellite around the epoch of the snapshot. A short form, an ellipse
that turns because the Earth is flattened and carries the ripples of the same flattening, is fitted to
that (seven numbers for each satellite); the shader in src/lib/space/interpolate.ts evaluates it. The
script then measures how far the packed numbers are from SGP4, at times that the fit has not seen.

Input:   data/raw/space/catalog/celestrak-active.csv.xz, data/processed/space/classes.json.xz
Output:  static/data/space/satellites.bin   orbits, purposes, networks: what the guided tour needs
         static/data/space/details.bin      names, numbers, operators, launches, published elements: on demand
         data/processed/space/orbits.json   epoch, window, errors, sizes, what is left out
         data/processed/space/reference.json  positions from the Python package, for the unit tests

The format is described in research/part-07/satellite-catalog.md.

Run:  OMP_NUM_THREADS=4 .venv/bin/python -I scripts/part-07/prepare_orbits.py [--epoch 2026-12-16T16:00:00Z]
Needs numpy and sgp4 (uv pip install -p .venv sgp4). Takes about three minutes.
"""

import argparse
import collections
import csv
import datetime
import hashlib
import io
import json
import lzma
import math
import pathlib
import re

import numpy as np
import sgp4
from sgp4 import omm
from sgp4.api import Satrec, SatrecArray, jday

ROOT = pathlib.Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw/space/catalog"
OUT = ROOT / "data/processed/space"
SITE = ROOT / "static/data/space"
UTC = datetime.timezone.utc

# WGS 72, as in SGP4. Kilometres and seconds.
RE, MU, J2 = 6378.135, 398600.8, 0.001082616
EARTH_TURN = 7.292115855e-5  # radians per second against the mean equinox
TAU = 2 * math.pi

WINDOW = 6 * 3600  # seconds before and after the epoch over which the short form is fitted
SAMPLES = 97
PURPOSES = ["navigation", "weather", "observation", "science", "communications", "broadband"]
MAINS = ["unknown", *PURPOSES, "other"]
NETWORKS = ["", "starlink", "oneweb", "leo", "qianfan", "guowang", "o3b", "rassvet", "geo"]


def sidereal(moment):
    """Greenwich mean sidereal time in radians (IAU 1982), with UTC for UT1."""
    t = (moment.timestamp() / 86400 + 2440587.5 - 2451545) / 36525
    s = -6.2e-6 * t**3 + 0.093104 * t**2 + (876600 * 3600 + 8640184.812866) * t + 67310.54841
    return math.radians(s / 240) % TAU


# ── The short form ──────────────────────────────────────────────────────────


def ellipse(p, t):
    """Positions (km, frame of the elements) at times t (1, K) for parameters p (N, 7):
    motion, eccentricity, inclination, node, perigee, anomaly, half the growth of the motion."""
    n, e, i, node, w, m, drag = (p[:, k : k + 1] for k in range(7))
    c, s = np.cos(i), np.sin(i)
    beta2 = 1 - e * e
    beta = np.sqrt(beta2)
    a0 = (MU / n**2) ** (1 / 3)
    g = 1.5 * J2 * (RE / (a0 * beta2)) ** 2 * n
    motion = n + 0.5 * g * beta * (3 * c * c - 1)
    a = a0 * (1 - 4 / 3 * drag * t / motion)
    m = m + (motion + drag * t) * t
    m = m - TAU * np.round(m / TAU)
    ea = m + e * np.sin(m) / np.sqrt(1 - 2 * e * np.cos(m) + e * e)
    for _ in range(4):
        ea = ea - (ea - e * np.sin(ea) - m) / (1 - e * np.cos(ea))
    r = 1 - e * np.cos(ea)
    u = np.arctan2(beta * np.sin(ea), np.cos(ea) - e) + w + 0.5 * g * (5 * c * c - 1) * t
    c2, s2 = np.cos(2 * u), np.sin(2 * u)
    j1 = 0.5 * J2 * RE * RE / (a * beta2)
    j2 = j1 / (a * beta2)
    dist = a * r * (1 - 1.5 * j2 * beta * (3 * c * c - 1)) + 0.5 * j1 * s * s * c2
    u = u - 0.25 * j2 * (7 * c * c - 1) * s2
    node = node - g * c * t + 1.5 * j2 * c * s2
    i = i + 1.5 * j2 * c * s * c2
    cu, su, cn, sn, ci, si = np.cos(u), np.sin(u), np.cos(node), np.sin(node), np.cos(i), np.sin(i)
    return np.stack([dist * (cu * cn - su * ci * sn), dist * (cu * sn + su * ci * cn), dist * su * si], -1)


def smooth(p):
    """Parameters without the jumps that circles and equatorial orbits cause."""
    n, e, i, node, w, m, drag = p.T
    return np.stack([n, e * np.cos(w + node), e * np.sin(w + node), i * np.cos(node), i * np.sin(node), m + w + node, drag], 1)


def rough(q):
    n, h, k, x, y, l, drag = q.T
    node, longitude = np.arctan2(y, x), np.arctan2(k, h)
    return np.stack([n, np.hypot(h, k), np.hypot(x, y), node, longitude - node, l - longitude, drag], 1)


STEP = np.array([1e-9, 1e-6, 1e-6, 1e-6, 1e-6, 1e-6, 1e-13])


def fit(start, t, r):
    """Least squares (Gauss-Newton) for a block of satellites. NaN in r marks times without a position."""
    q = smooth(start)
    for _ in range(4):
        miss = np.nan_to_num(r - ellipse(rough(q), t)).reshape(len(q), -1)
        jac = np.stack(
            [((ellipse(rough(q + d), t) - ellipse(rough(q - d), t)) / (2 * STEP[k])).reshape(len(q), -1) for k, d in enumerate(np.diag(STEP))],
            -1,
        )
        normal = np.einsum("nsi,nsj->nij", jac, jac)
        scale = 1 / np.sqrt(np.einsum("nii->ni", normal))
        normal = normal * scale[:, :, None] * scale[:, None, :] + np.eye(7) * 1e-10
        q = q + np.linalg.solve(normal, (np.einsum("nsi,ns->ni", jac, miss) * scale)[:, :, None])[:, :, 0] * scale
    return rough(q)


def propagate(sats, epoch, t):
    jd, fr = jday(epoch.year, epoch.month, epoch.day, epoch.hour, epoch.minute, epoch.second)
    error, r, v = SatrecArray(sats).sgp4(np.full(len(t), jd), fr + t / 86400)
    r[error > 0] = np.nan
    v[error > 0] = np.nan
    return r, v


# ── Packing ─────────────────────────────────────────────────────────────────


class Pack:
    """One file: "HWCS", length of the header, header (JSON), columns. A column holds whole numbers of
    1 to 6 bytes, the highest bytes of all satellites first; value = offset + scale × number."""

    def __init__(self, header):
        self.header = header | {"columns": {}}
        self.body = b""

    def numbers(self, name, values, size, scale=1, offset=0):
        ints = np.rint((np.asarray(values, float) - offset) / scale).astype(np.int64)
        if ints.min() < 0 or ints.max() >= 1 << (8 * size):
            raise SystemExit(f"{name} does not fit into {size} bytes: {ints.min()} to {ints.max()}")
        self.header["columns"][name] = {"at": len(self.body), "bytes": size, "scale": scale, "offset": offset}
        self.body += b"".join(((ints >> (8 * (size - 1 - k))) & 255).astype(np.uint8).tobytes() for k in range(size))
        return ints * scale + offset

    def texts(self, name, values):
        data = "\n".join(values).encode()
        self.header["columns"][name] = {"at": len(self.body), "length": len(data)}
        self.body += data

    def write(self, path):
        head = json.dumps(self.header, ensure_ascii=False, separators=(",", ":")).encode()
        data = b"HWCS" + len(head).to_bytes(4, "little") + head + self.body
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return len(data)


def spread(km):
    return {
        "median": round(float(np.median(km)), 3),
        "p99": round(float(np.percentile(km, 99)), 3),
        "max": round(float(km.max()), 3),
        "over5km": int((km > 5).sum()),
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--epoch", help="moment at which the time of the site is 0; default: the full hour after the download")
    args = parser.parse_args()
    manifest = json.loads((RAW / "manifest.json").read_text())
    retrieved = datetime.datetime.fromisoformat(manifest["active"]["retrieved"])
    if args.epoch:
        epoch = datetime.datetime.fromisoformat(args.epoch.replace("Z", "+00:00"))
    else:
        epoch = (retrieved + datetime.timedelta(minutes=59, seconds=59)).replace(minute=0, second=0)

    rows = list(csv.DictReader(io.StringIO(lzma.decompress((RAW / "celestrak-active.csv.xz").read_bytes()).decode())))
    classes = json.loads(lzma.decompress((OUT / "classes.json.xz").read_bytes()))
    if [int(r["NORAD_CAT_ID"]) for r in rows] != classes["id"]:
        raise SystemExit("classes.json.xz belongs to another catalogue: run classify_satellites.py")
    sats = []
    for r in rows:
        s = Satrec()
        omm.initialize(s, r)
        sats.append(s)

    # A satellite whose own elements say that it has come down before the epoch is not shown.
    start, left_out, keep = [], [], []
    jd, fr = jday(epoch.year, epoch.month, epoch.day, epoch.hour, epoch.minute, epoch.second)
    for k, s in enumerate(sats):
        error, _, _ = s.sgp4(jd, fr)
        if error:
            left_out.append({"id": classes["id"][k], "name": classes["name"][k], "elementsFrom": rows[k]["EPOCH"], "sgp4Error": error})
            continue
        start.append([s.nm / 60, s.em, s.im, s.Om, s.om, s.mm, 0])
        keep.append(k)
    start = np.array(start)

    # Order: by network, then by plane. Neighbours in the file are neighbours in the sky, which packs better.
    node = np.round(np.degrees(start[:, 3]), 1)
    order = sorted(
        range(len(keep)),
        key=lambda j: (NETWORKS.index(classes["network"][keep[j]] or "") or 99, round(math.degrees(start[j, 2])), node[j], start[j, 4] + start[j, 5]),
    )
    keep = [keep[j] for j in order]
    start = start[order]
    rows = [rows[k] for k in keep]
    sats = [sats[k] for k in keep]
    classes = {name: [column[k] for k in keep] for name, column in classes.items()}
    count = len(sats)

    t = np.linspace(-WINDOW, WINDOW, SAMPLES)
    fitted = np.concatenate([fit(start[a : a + 1000], t[None, :], propagate(sats[a : a + 1000], epoch, t)[0]) for a in range(0, count, 1000)])
    theta = sidereal(epoch)
    turn = lambda x: np.mod(x, TAU)

    # ── satellites.bin ──
    stamp = epoch.strftime("%Y-%m-%dT%H:%M:%SZ")
    snapshot = f"{stamp}/{count}/{manifest['active']['sha256'][:8]}"
    angle = TAU / (1 << 24)
    sky = Pack({})
    least = float(np.floor(fitted[:, 0].min() * 1e6) / 1e6)
    motion = sky.numbers("motion", fitted[:, 0], 4, 1e-12, least)
    packed = np.stack(
        [
            motion,
            sky.numbers("eccentricity", fitted[:, 1], 3, 1 / (1 << 24)),
            sky.numbers("inclination", fitted[:, 2], 3, math.pi / (1 << 24)),
            # From Greenwich at the epoch, not from the equinox.
            sky.numbers("node", turn(fitted[:, 3] - theta) % (TAU - angle / 2), 3, angle) + theta,
            sky.numbers("perigee", turn(fitted[:, 4]) % (TAU - angle / 2), 3, angle),
            sky.numbers("anomaly", turn(fitted[:, 5]) % (TAU - angle / 2), 3, angle),
            sky.numbers("drag", fitted[:, 6], 3, 1e-16, -8e-10),
        ],
        1,
    )
    sky.numbers("network", [NETWORKS.index(x or "") for x in classes["network"]], 1)
    sky.numbers("purposes", [sum(1 << PURPOSES.index(p) for p in ps) for ps in classes["purposes"]], 1)
    sky.numbers("main", [MAINS.index(x or "unknown") for x in classes["main"]], 1)

    # ── How far the packed numbers are from SGP4 ──
    rng = np.random.default_rng(7)
    check = np.sort(rng.uniform(-WINDOW, WINDOW, 121))
    period = TAU / start[:, 0] / 60
    worst = np.zeros(count)
    inner = np.zeros(count)
    beyond = {h: np.zeros(count) for h in (12, 24)}
    partly = []
    for a in range(0, count, 1000):
        part, p = sats[a : a + 1000], packed[a : a + 1000]
        r, _ = propagate(part, epoch, check)
        miss = np.linalg.norm(ellipse(p, check[None, :]) - r, axis=-1)
        partly += [a + k for k in np.nonzero(np.isnan(miss).any(1))[0]]
        worst[a : a + 1000] = np.nanmax(miss, 1)
        inner[a : a + 1000] = np.nanmax(miss[:, np.abs(check) <= WINDOW / 2], 1)
        for h, out in beyond.items():
            far = np.array([-h, h]) * 3600.0
            miss = np.linalg.norm(ellipse(p, far[None, :]) - propagate(part, epoch, far)[0], axis=-1)
            out[a : a + 1000] = np.nan_to_num(miss).max(1)
    near = period < 225
    age = np.array([(epoch - datetime.datetime.fromisoformat(r["EPOCH"]).replace(tzinfo=UTC)).total_seconds() / 3600 for r in rows])
    report = {
        "epoch": stamp,
        "retrieved": manifest["active"]["retrieved"],
        "count": count,
        "leftOut": left_out,
        "comesDownWithinWindow": [classes["name"][k] for k in partly],
        "windowSeconds": WINDOW,
        "sgp4": f"Python package sgp4 {sgp4.__version__}",
        "errorKm": {
            "largest within the window, below 225 min": spread(worst[near]),
            "largest within the window, 225 min and more": spread(worst[~near]),
            "largest within half the window, all": spread(inner),
            "12 h from the epoch, all": spread(beyond[12]),
            "24 h from the epoch, all": spread(beyond[24]),
        },
        "worst": [{"name": classes["name"][k], "km": round(float(worst[k]), 2), "periodMin": round(float(period[k]))} for k in np.argsort(-worst)[:10]],
        "elementsAgeHours": {
            "oldest": round(float(age.max()), 1),
            "p95": round(float(np.percentile(age, 95)), 1),
            "median": round(float(np.median(age)), 1),
            "newest": round(float(age.min()), 1),
            "olderThan3Days": int((age > 72).sum()),
            "epochAfterZero": int((age < 0).sum()),
        },
    }

    sky.header = {
        "snapshot": snapshot,
        "epoch": stamp,
        "retrieved": manifest["active"]["retrieved"],
        "count": count,
        "window": WINDOW,
        "fit": {"medianKm": spread(worst)["median"], "p99Km": spread(worst)["p99"], "maxKm": spread(worst)["max"]},
        "networks": NETWORKS,
        "purposes": PURPOSES,
        "mains": MAINS,
        "source": "CelesTrak GP data, GCAT (J. McDowell, planet4589.org/space/gcat, CC BY 4.0); processed",
        "columns": sky.header["columns"],
    }
    sizes = {"satellites.bin": sky.write(SITE / "satellites.bin")}

    # ── details.bin ──
    more = Pack({"snapshot": snapshot})
    epochs = [datetime.datetime.fromisoformat(r["EPOCH"]).replace(tzinfo=UTC) for r in rows]
    first = datetime.datetime(min(epochs).year, 1, 1, tzinfo=UTC)
    more.numbers("id", classes["id"], 3)
    more.numbers("epoch", [e.timestamp() * 1000 for e in epochs], 6, 1e-3, first.timestamp() * 1000)
    more.numbers("meanMotion", [float(r["MEAN_MOTION"]) for r in rows], 4, 1e-8)
    more.numbers("eccentricity", [float(r["ECCENTRICITY"]) for r in rows], 4, 1e-8)
    for name, field in (("inclination", "INCLINATION"), ("raan", "RA_OF_ASC_NODE"), ("perigee", "ARG_OF_PERICENTER"), ("anomaly", "MEAN_ANOMALY")):
        more.numbers(name, [float(r[field]) for r in rows], 3, 1e-4)
    more.numbers("bstar", [float(r["BSTAR"]) for r in rows], 6, 1e-12, -100)
    # Days since 1957-01-01; 0 stands for "not given".
    origin = datetime.date(1957, 1, 1)
    more.numbers("launch", [(datetime.date.fromisoformat(d) - origin).days if d else 0 for d in classes["launch"]], 2)
    for name in ("owner", "category"):
        table = ["", *sorted({x for x in classes[name] if x})]
        more.header[name] = table
        more.numbers(name, [table.index(x or "") for x in classes[name]], 2 if len(table) > 255 else 1)
    more.texts("name", classes["name"])
    more.texts("designator", classes["designator"])
    more.header["launchFrom"] = origin.isoformat()
    sizes["details.bin"] = more.write(SITE / "details.bin")
    report["bytes"] = sizes
    report["sha256"] = {f: hashlib.sha256((SITE / f).read_bytes()).hexdigest() for f in sizes}
    (OUT / "orbits.json").write_text(json.dumps(report, ensure_ascii=False, indent="\t") + "\n")

    # ── reference.json ──
    # Published verification cases of Vallado et al., as they come with the package, and satellites of
    # this catalogue on the turning Earth.
    folder = pathlib.Path(sgp4.__file__).parent
    cases = {}
    lines = [x for x in (folder / "SGP4-VER.TLE").read_text().splitlines() if x[:2] in ("1 ", "2 ")]
    blocks = re.split(r"(?m)^(\d+) xx\n", (folder / "tcppver.out").read_text())
    for one, two in zip(lines[::2], lines[1::2]):
        s = Satrec.twoline2rv(one[:69], two[:69])
        cases.setdefault(s.satnum, []).append(s)
    verification = []
    for number, text in zip(blocks[1::2], blocks[2::2]):
        s = cases[int(number)].pop(0)
        vectors = [[float(x) for x in line.split()[:7]] for line in text.strip().splitlines()]
        # Some cases are there to test that an orbit which does not exist is refused.
        refused = [v[0] for v in vectors if s.sgp4_tsince(v[0])[0]]
        vectors = [v for v in vectors if v[0] not in refused]
        verification.append(
            {
                "id": int(number),
                "elements": {
                    "epoch": (s.jdsatepoch - 2440587.5 + s.jdsatepochF) * 86_400_000,
                    "meanMotion": s.no_kozai * 1440 / TAU,
                    "eccentricity": s.ecco,
                    "inclination": math.degrees(s.inclo),
                    "node": math.degrees(s.nodeo),
                    "perigee": math.degrees(s.argpo),
                    "anomaly": math.degrees(s.mo),
                    "bstar": s.bstar,
                },
                "minutesKmKms": vectors if len(vectors) < 8 else vectors[:: max(1, len(vectors) // 6)],
                "refused": refused[:3],
            }
        )
    chosen = {name: classes["name"].index(name) for name in ("ISS (ZARYA)", "STARLINK-1008", "ONEWEB-0012", "O3B PFM") if name in classes["name"]}
    chosen |= {classes["name"][k]: int(k) for k in (np.argmax(start[:, 1]), np.argmax(period), np.argsort(-worst)[0], count - 1)}
    times = np.array([-WINDOW, -5000.0, 0.0, 1234.5, WINDOW])
    places = {}
    for name, k in chosen.items():
        r, v = propagate([sats[k]], epoch, times)
        angle_ = theta + EARTH_TURN * times
        x, y, z = r[0].T
        places[name] = {
            "index": k,
            "seconds": times.tolist(),
            "world": (np.stack([x * np.cos(angle_) + y * np.sin(angle_), z, x * np.sin(angle_) - y * np.cos(angle_)], 1) * 1000).round(1).tolist(),
            "speed": (np.linalg.norm(v[0], axis=1) * 1000).round(3).tolist(),
        }
    text = json.dumps({"source": f"sgp4 {sgp4.__version__}: SGP4-VER.TLE, tcppver.out (Vallado et al. 2006)", "epoch": stamp, "verification": verification, "catalogue": places})
    (OUT / "reference.json").write_text(text + "\n")
    print(json.dumps(report, indent=1, ensure_ascii=False))


if __name__ == "__main__":
    main()
