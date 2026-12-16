"""The interface's pixel icons: 8 by 8, one colour (currentColor), written as SVG to herdr-app/sprite/px/.

Shown at 12 pt (1.5 pt a pixel: 3 whole device pixels on Retina), so they stay sharp.
The torch is the working spinner: 4 frames, shown in turn by the mod's clock.

    python3 critters/px.py
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "herdr-app/sprite/px"

ICONS = {
    "check": """
        ........
        .......#
        ......##
        #....##.
        ##..##..
        .####...
        ..##....
        ........""",
    "chevron-right": """
        ........
        ..##....
        ...##...
        ....##..
        ....##..
        ...##...
        ..##....
        ........""",
    "chevron-down": """
        ........
        ........
        .#....#.
        .##..##.
        ..####..
        ...##...
        ........
        ........""",
    "plus": """
        ........
        ...##...
        ...##...
        .######.
        .######.
        ...##...
        ...##...
        ........""",
    "pin": """
        ..####..
        ..####..
        ...##...
        .######.
        .######.
        ...##...
        ...##...
        ...#....""",
    "pin-off": """
        #.####..
        .#####..
        ..###...
        .######.
        .#####..
        ...###..
        ...##.#.
        ...#...#""",
    "clock": """
        ..####..
        .#....#.
        #..#...#
        #..#...#
        #..###.#
        #......#
        .#....#.
        ..####..""",
    "layers": """
        ...##...
        .##..##.
        #......#
        .##..##.
        #..##..#
        .##..##.
        ...##...
        ........""",
    "branch": """
        .#....#.
        .#....#.
        .#....#.
        .#...#..
        .#..#...
        .###....
        .#......
        .#......""",
    "server": """
        ########
        #.#....#
        ########
        ........
        ########
        #.#....#
        ########
        ........""",
    "monitor": """
        ########
        #......#
        #......#
        #......#
        ########
        ...##...
        ..####..
        ........""",
    "inbox": """
        ........
        #......#
        #......#
        #......#
        ###..###
        #..##..#
        #......#
        ########""",
    "question": """
        ..####..
        .##..##.
        .....##.
        ....##..
        ...##...
        ...##...
        ........
        ...##...""",
    "review": """
        ........
        ..####..
        .#....#.
        #..##..#
        #..##..#
        .#....#.
        ..####..
        ........""",
    "blocked": """
        ..####..
        .##..##.
        ###..###
        ###..###
        ########
        ###..###
        .######.
        ..####..""",
    "done": """
        ........
        ......##
        .....##.
        ##..##..
        .####...
        ..##....
        ........
        ........""",
    "update": """
        ...##...
        ...##...
        ........
        ..###...
        ...##...
        ...##...
        ...##...
        ..####..""",
    "torch-0": """
        ....#...
        ...##...
        ..###...
        ..####..
        ..####..
        ...##...
        ...##...
        ...##...""",
    "torch-1": """
        ...#....
        ...##...
        ..###...
        ..####..
        ..####..
        ...##...
        ...##...
        ...##...""",
    "torch-2": """
        ........
        ...#.#..
        ..###...
        ..####..
        ..####..
        ...##...
        ...##...
        ...##...""",
    "torch-3": """
        ...#....
        ....#...
        ...###..
        ..####..
        ..####..
        ...##...
        ...##...
        ...##...""",
}


def svg(art: str) -> str:
    rows = [r.strip() for r in art.strip().splitlines()]
    assert len(rows) == 8 and all(len(r) == 8 for r in rows), rows
    # One rect per run of pixels in a row, so the file stays small.
    rects = []
    for y, row in enumerate(rows):
        x = 0
        while x < 8:
            if row[x] == "#":
                end = x
                while end < 8 and row[end] == "#":
                    end += 1
                rects.append(f'<rect x="{x}" y="{y}" width="{end - x}" height="1"/>')
                x = end
            else:
                x += 1
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8" '
            'fill="currentColor" shape-rendering="crispEdges">' + "".join(rects) + "</svg>\n")


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for name, art in ICONS.items():
        (OUT / f"{name}.svg").write_text(svg(art))
    print(f"{len(ICONS)} icons in {OUT}")
