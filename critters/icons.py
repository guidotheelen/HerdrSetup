# /// script
# dependencies = ["pillow"]
# ///
"""Pixel icons for the spaces in the sidebar: 8 by 8, white on the space's color.

    uv run critters/icons.py          write the SVGs into the pixel-spaces mod
    uv run critters/icons.py <dir>    only a preview, <dir>/icons.png
"""
import sys
from pathlib import Path

ICONS = {
    "sword": [
        "......##",
        ".....###",
        "....###.",
        "#..###..",
        ".####...",
        "..##....",
        ".####...",
        "##..#...",
    ],
    "shield": [
        "########",
        "###..###",
        "###..###",
        "#......#",
        "###..###",
        ".##..##.",
        "..#..#..",
        "...##...",
    ],
    "key": [
        ".###....",
        "#...#...",
        "#...#...",
        ".####...",
        "...#....",
        "...###..",
        "...#....",
        "...##...",
    ],
    "heart": [
        "........",
        ".##..##.",
        "########",
        "########",
        "########",
        ".######.",
        "..####..",
        "...##...",
    ],
    "star": [
        "...##...",
        "...##...",
        "########",
        ".######.",
        "..####..",
        ".######.",
        ".##..##.",
        "##....##",
    ],
    "crown": [
        "........",
        "#..##..#",
        "##.##.##",
        "########",
        "########",
        "########",
        "........",
        "########",
    ],
    "potion": [
        "..####..",
        "...##...",
        "...##...",
        "..#..#..",
        ".#....#.",
        "########",
        "########",
        ".######.",
    ],
    "pine": [
        "...##...",
        "..####..",
        ".######.",
        "..####..",
        ".######.",
        "########",
        "...##...",
        "...##...",
    ],
    "moon": [
        "..####..",
        ".###....",
        "###.....",
        "###.....",
        "###.....",
        "###.....",
        ".###....",
        "..####..",
    ],
    "gem": [
        ".######.",
        "##.##.##",
        "########",
        ".######.",
        "..####..",
        "..####..",
        "...##...",
        "........",
    ],
    "mushroom": [
        "..####..",
        ".##..##.",
        "###..###",
        "########",
        "........",
        "..####..",
        "..####..",
        "..####..",
    ],
    "anchor": [
        "...##...",
        "..#..#..",
        "...##...",
        ".######.",
        "...##...",
        "#..##..#",
        "##.##.##",
        ".######.",
    ],
    "bell": [
        "...##...",
        "..####..",
        ".######.",
        ".######.",
        ".######.",
        "########",
        "........",
        "...##...",
    ],
    "flag": [
        "#.......",
        "######..",
        "#######.",
        "######..",
        "#.......",
        "#.......",
        "#.......",
        "#.......",
    ],
    "fish": [
        "........",
        "..###..#",
        ".#####.#",
        "#.######",
        "#######.",
        ".#####.#",
        "..###..#",
        "........",
    ],
    "tower": [
        "#.#..#.#",
        "########",
        ".######.",
        ".######.",
        ".##..##.",
        ".##..##.",
        ".######.",
        "########",
    ],
    "leaf": [
        "....####",
        "..######",
        ".####.##",
        ".###.###",
        "###.####",
        "##.####.",
        ".#.###..",
        "#.......",
    ],
}

OUT = Path(__file__).resolve().parent.parent / "herdr-app" / "mods" / "pixel-spaces" / "icons"


def svg(rows):
    rects = "".join(f'<rect x="{x}" y="{y}" width="1" height="1"/>'
                    for y, r in enumerate(rows) for x, c in enumerate(r) if c == "#")
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 8 8" fill="currentColor" shape-rendering="crispEdges">{rects}</svg>\n'


def preview(path):
    from PIL import Image, ImageDraw
    colors = ["#22a99a", "#e3814f", "#5b8def", "#8b7cf6", "#3fae6a", "#d9649a"]
    S, P = 6, 6  # 6 px a pixel, 6 px padding: an 18 pt tile at 2x is 36 px with 3 px pixels; this is bigger to judge
    tile = 8 * S + 2 * P
    img = Image.new("RGB", (len(ICONS) * (tile + 10) + 10, tile + 20), "#16171a")
    d = ImageDraw.Draw(img)
    for i, (name, rows) in enumerate(ICONS.items()):
        ox, oy = 10 + i * (tile + 10), 10
        d.rounded_rectangle([ox, oy, ox + tile, oy + tile], 10, fill=colors[i % len(colors)])
        for y, r in enumerate(rows):
            for x, c in enumerate(r):
                if c == "#":
                    d.rectangle([ox + P + x * S, oy + P + y * S, ox + P + x * S + S - 1, oy + P + y * S + S - 1], fill="white")
    img.save(path)


if __name__ == "__main__":
    for name, rows in ICONS.items():
        assert len(rows) == 8 and all(len(r) == 8 for r in rows), name
    if len(sys.argv) > 1:
        preview(Path(sys.argv[1]) / "icons.png")
    else:
        OUT.mkdir(exist_ok=True)
        for old in OUT.glob("*.svg"):
            old.unlink()
        for name, rows in ICONS.items():
            (OUT / f"{name}.svg").write_text(svg(rows))
        print(f"{len(ICONS)} icons in {OUT}")
