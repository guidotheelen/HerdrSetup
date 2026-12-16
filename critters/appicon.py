# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""Herdr's app icon as pixel art: the ram with its curled horn and >- prompt eye, on a 24 x 24 grid.

    uv run critters/appicon.py            critters/appicon.png, and set as Herdr.app's icon
    uv run critters/appicon.py <png>      only the PNG

The icon is set as a custom Finder icon, so the app's own files and signature stay as they are.
A Herdr update replaces the app and with it the icon: run this again.

Art: '#' night, '.' parchment, ' ' outside the rounded square.
"""

import subprocess
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
APP = Path("/Applications/Herdr.app")
SIZE, CELL = 1024, 34  # 24 cells of 34 px: 816 px, the body of a macOS icon, centred
NIGHT = (27, 29, 51, 255)  # camp theme background
PARCHMENT = (232, 220, 192, 255)  # camp theme foreground

ART = """
  ....................
 .........#######......
..........#.....#.......
..........#.###.#.......
..........#.#.#.#.......
....#######...#.#..####.
...############.#.######
..###.#########.#.######
..####.#..##############
..###.##################
..######################
..######################
...#####################
.....###################
.......#################
........################
.........###############
.........###############
.........###############
.........###############
.........###############
.........###############
 .........#############
  .........###########
"""


def draw() -> Image.Image:
    rows = ART.strip("\n").split("\n")
    n = len(rows)
    off = (SIZE - n * CELL) // 2
    img = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
    for y, row in enumerate(rows):
        row = row.ljust(n)
        assert len(row) == n, f"row {y} is {len(row)} wide"
        for x, c in enumerate(row):
            if c in ".#":
                x0, y0 = off + x * CELL, off + y * CELL
                img.paste(NIGHT if c == "#" else PARCHMENT, (x0, y0, x0 + CELL, y0 + CELL))
    return img


def apply(png: Path) -> None:
    js = f"""
ObjC.import('AppKit');
const img = $.NSImage.alloc.initWithContentsOfFile('{png}');
if (!$.NSWorkspace.sharedWorkspace.setIconForFileOptions(img, '{APP}', 0)) throw 'setIcon failed';
"""
    subprocess.run(["osascript", "-l", "JavaScript", "-e", js], check=True)
    subprocess.run(["touch", str(APP)], check=True)
    subprocess.run(["killall", "Dock"], check=False)  # the Dock caches icons


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "appicon.png"
    draw().save(out)
    print(out)
    if len(sys.argv) == 1:
        apply(out)
        print(f"icon set on {APP}")


if __name__ == "__main__":
    main()
