"""Models the room of the Internet exchange point for "A network of networks", step 5 of Part 04.

One part, `exchange-room`, in metres of its own: x to the right, y up, z towards the visitor,
origin in the middle of the floor. It is cut open in front, on the right and above. The racks
are those of the provider's building; new is the switch in the middle one, which has a port for
every network. Where ports and cables are: src/lib/travel/layout/interconnect.json, which the
viewer reads too. What is true of such a room: research/internet-exchange-points/README.md.

Run:  .venv/bin/python scripts/assets/build_interconnect.py && node scripts/assets/optimize.mjs interconnect
"""

import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import forge as f  # noqa: E402
import travel as t  # noqa: E402
from build_cell import Kit, even, ladder  # noqa: E402
from build_exchange import cabinet, guide, port, rack_closed, rack_open  # noqa: E402

L = t.layout["interconnect"]
(X0, X1), (Z0, Z1) = L["room"]["x"], L["room"]["z"]
WALL, THICK, SLAB = L["room"]["wall"], L["room"]["thick"], L["room"]["slab"]
FRONT = L["front"]
SWITCH, PORTS, TRAY = L["switch"], L["ports"], L["tray"]
FINISHES = ["plaster", "section", "white", "white-matte", "grey", "graphite", "black", "concrete-dark", "steel", "stainless", "galvanised", "fiber-yellow", "cable-grey", "lamp-green", "ceiling", "tile-grey"]


def shell(k):
    """Raised floor on its slab, and two walls whose cut edges are dark."""
    k.box((X0 - THICK, -SLAB, Z0 - THICK), (X1, -0.05, Z1), "section", "t")
    k.floor(X0, Z0, X1, Z1, -0.012, "concrete-dark")
    side, gap = 0.6, 0.008
    xs = [X0, *[x / 10 for x in range(-18, 19, 6)], X1]
    zs = [Z0, *[round(-1.2 + side * i, 3) for i in range(5)], Z1]
    for a, b in zip(xs, xs[1:]):
        for c, d in zip(zs, zs[1:]):
            k.box((a + gap, -0.04, c + gap), (b - gap, 0, d - gap), "ceiling", "b", 0.004)
    for lo, hi in (((X0 - THICK, -0.05, Z0 - THICK), (X1, WALL, Z0)), ((X0 - THICK, -0.05, Z0), (X0, WALL, Z1))):
        k.box(lo, hi, "plaster", "tb")
        k.quad((lo[0], WALL, hi[2]), (hi[0], WALL, hi[2]), (hi[0], WALL, lo[2]), (lo[0], WALL, lo[2]), "section")
    # Skirting, and a door in the left wall.
    k.box((X0, 0, Z0), (X1, 0.09, Z0 + 0.014), "white-matte", "nb")
    for a, b in ((Z0, 0.22), (1.18, Z1)):
        k.box((X0, 0, a), (X0 + 0.014, 0.09, b), "white-matte", "wb")
    k.box((X0, 0, 0.22), (X0 + 0.03, 2.1, 1.18), "grey", "wb", 0.006)
    k.box((X0 + 0.03, 0.02, 0.28), (X0 + 0.045, 2.04, 1.12), "white", "w", 0.005)
    k.box((X0 + 0.045, 1.0, 0.34), (X0 + 0.1, 1.03, 0.48), "stainless", "w")


def overhead(k):
    """A ladder along the racks on two brackets; the cables of the networks bend over its front."""
    y, z = TRAY["y"] - 0.1, TRAY["z"] - 0.2
    ladder(k, (-1.55, y, z), (1.55, y, z), 0.34, 0.2)
    for x in (-1.45, -0.62, 0.62, 1.45):
        k.box((x - 0.018, 2.2, z - 0.06), (x + 0.018, y - 0.03, z - 0.02), "galvanised", "b")
        k.box((x - 0.018, y - 0.06, z - 0.2), (x + 0.018, y - 0.03, z + 0.2), "galvanised")


def switch(k):
    """The rack with the switch: six ports in use, and many more that are free."""
    cabinet(k, L["rack"]["width"], L["rack"]["depth"])
    (x0, x1), (y0, y1) = SWITCH["x"], SWITCH["y"]
    z = SWITCH["z"] - FRONT
    # Plain plates above and below, as deep as the rails.
    for a, b in ((0.14, 0.31), (0.315, 0.485), (0.49, 0.66), (0.665, 0.835), (1.53, 1.7), (1.705, 1.875), (1.88, 2.05)):
        k.box((x0, a, -0.06), (x1, b, -0.012), "white-matte", "n", 0.003)
    k.box((x0, 0.84, -0.05), (x1, 0.93, 0), "grey", "n", 0.003)
    for i in range(16):
        k.box((x0 + 0.03 + 0.027 * i, 0.855, 0), (x0 + 0.045 + 0.027 * i, 0.915, 0.0015), "graphite", "nbtew")
    with k.at(0, 1.45, 0):
        guide(k, 0)
    k.box((x0, y0, -0.5), (x1, y1, z), "graphite", "n", 0.006)
    for s in (-1, 1):
        x = s * (x1 - 0.013)
        for y in (y0 + 0.05, y1 - 0.14):
            k.rod((x, y, z), (x, y, z + 0.03), 0.004, "stainless", 8, "q")
            k.rod((x, y + 0.09, z), (x, y + 0.09, z + 0.03), 0.004, "stainless", 8, "q")
            k.rod((x, y, z + 0.03), (x, y + 0.09, z + 0.03), 0.004, "stainless", 8)
    # The row in use: each port in a light frame of its own.
    w, h = PORTS["size"]
    for x in PORTS["x"]:
        y = PORTS["y"]
        k.box((x - w / 2 - 0.007, y - h / 2 - 0.007, z), (x + w / 2 + 0.007, y + h / 2 + 0.007, z + 0.006), "white", "n", 0.002)
        port(k, x, y, w, h, z + 0.0065)
        k.box((x - w * 0.38, y - h * 0.38, z + 0.0065), (x + w * 0.38, y + h * 0.38, z + 0.045), "white", "n", 0.003)
        k.box((x - 0.004, y + h / 2 + 0.016, z), (x + 0.004, y + h / 2 + 0.022, z + 0.002), "lamp-green", "nb")
    # Free ones. Between the rows is the place where the signal shines through the case.
    for row in range(4):
        y = 1.186 - 0.058 * row
        k.box((-0.206, y - 0.019, z), (0.206, y + 0.019, z + 0.003), "grey", "n", 0.0015)
        for i in range(12):
            port(k, -0.187 + 0.034 * i, y, 0.025, 0.02, z + 0.0035)


def build(k):
    shell(k)
    overhead(k)
    for x in L["racks"]:
        with k.at(x, 0, FRONT):
            (switch if x == 0 else rack_closed if abs(x) > 1 else rack_open)(k)


def main():
    f.reset()
    palette = t.palette("interconnect", *FINISHES)
    kit = Kit(0)
    build(kit)
    room = kit.build("exchange-room", palette)
    if "--plain" not in sys.argv:
        t.shade([room], 0.5, 0.75, 96)
        even(room, 0.75, 0.25, 12)
    t.export("interconnect", [room])


if __name__ == "__main__":
    main()
