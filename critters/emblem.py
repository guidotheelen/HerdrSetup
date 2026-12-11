# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""The Inbox's empty state: a quiet keep under a crescent moon, its banner stirring.

    uv run critters/emblem.py            frames -> herdr-app/sprite/emblem/<version>/, and the inbox mod pointed at them
    uv run critters/emblem.py <dir>      only a preview strip and GIF in <dir>

Drawn like the critters: white pixels on a small grid, saved at 6x and shown at 3 pt a pixel,
so each lands on whole screen pixels. Four frames: the banner waves in two, and one star twinkles.
"""

import hashlib
import os
import re
import shutil
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
APP = HERE.parent / "herdr-app"
OUT = APP / "sprite" / "emblem"
MOD = APP / "mods" / "inbox" / "main.js"
SCALE = 6  # shown at 3 pt per pixel: 6 screen pixels on Retina

WHITE = (242, 242, 242, 255)
DIM = (242, 242, 242, 110)

# The keep: '#' white, '.' empty. The banner and the stars are drawn per frame.
KEEP = [
    "..............#...............",
    "..............#...............",
    "..............#...............",
    "..............#...............",
    "..........#.#.#.#.#...........",
    "..........#########...........",
    "...........#######............",
    "...........###.###............",
    "...........##...##............",
    "...........##...##............",
    "...........#######............",
    "...#.#.#...#######...#.#.#....",
    "...#######.#######.#######....",
    "...#######.#######.#######....",
    "...###.###.#######.###.###....",
    "...###.###.###.###.###.###....",
    "...#######.##...##.#######....",
    "...#######.##...##.#######....",
    "..#########################...",
]
MOON = [(1, 1), (2, 0), (3, 0), (0, 2), (0, 3), (1, 4), (2, 5), (3, 5), (1, 2), (1, 3)]
STARS = [(7, 2), (24, 1), (27, 6), (21, 4), (9, 6)]
# The banner flies right from the pole top, rows 0-2, in two shapes.
BANNERS = [
    [(15, 0), (16, 0), (17, 0), (18, 0), (15, 1), (16, 1), (17, 1), (15, 2)],
    [(15, 0), (16, 0), (17, 0), (15, 1), (16, 1), (17, 1), (18, 1), (15, 2), (16, 2)],
]  # on the pole top, rows 0-2 of the keep
W, H = len(KEEP[0]), len(KEEP) + 1


def frame(i: int) -> Image.Image:
    img = Image.new("RGBA", (W, H))
    for y, row in enumerate(KEEP):
        for x, c in enumerate(row):
            if c == "#":
                img.putpixel((x, y + 1), WHITE)
    for x, y in BANNERS[i // 2 % 2]:
        img.putpixel((x, y + 1), WHITE)
    for x, y in MOON:
        img.putpixel((x + 1, y + 1), WHITE)
    for k, (x, y) in enumerate(STARS):
        img.putpixel((x, y), DIM if (k + i) % 4 == 0 else WHITE)
    return img


FRAMES = [frame(i) for i in range(4)]


def preview(dest: Path) -> None:
    dest.mkdir(parents=True, exist_ok=True)
    k, bg = 8, (24, 24, 28, 255)
    big = []
    for f in FRAMES:
        im = Image.new("RGBA", (W * k + 16, H * k + 16), bg)
        im.alpha_composite(f.resize((W * k, H * k), Image.NEAREST), (8, 8))
        big.append(im.convert("RGB"))
    strip = Image.new("RGB", (len(big) * big[0].width, big[0].height))
    for n, im in enumerate(big):
        strip.paste(im, (n * im.width, 0))
    strip.save(dest / "emblem-strip.png")
    big[0].save(dest / "emblem.gif", save_all=True, append_images=big[1:], duration=600, loop=0)
    print(f"preview -> {dest}")


def render() -> None:
    version = hashlib.sha1(Path(__file__).read_bytes()).hexdigest()[:8]
    for old in OUT.glob("*"):
        if old.is_dir() and old.name != version:
            shutil.rmtree(old)
    d = OUT / version
    d.mkdir(parents=True, exist_ok=True)
    for i, f in enumerate(FRAMES):
        f.resize((W * SCALE, H * SCALE), Image.NEAREST).save(d / f"{i}.png", optimize=True)
    text = MOD.read_text()
    new = re.sub(r'const EMBLEM = "[^"]*";', f'const EMBLEM = "sprite/emblem/{version}";', text)
    if new != text:
        MOD.write_text(new)
        link = Path.home() / ".config" / "herdr-app" / "mods" / "inbox" / "main.js"
        if link.is_symlink():
            os.utime(link, follow_symlinks=False)
    print(f"{len(FRAMES)} frames -> {d}")


if __name__ == "__main__":
    preview(Path(sys.argv[1])) if len(sys.argv) > 1 else render()
