# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""The Inbox's empty state: small fantasy scenes, one at a time, in the critters' style.

    uv run critters/emblem.py            frames -> herdr-app/sprite/emblem/<version>/, and the inbox mod pointed at them
    uv run critters/emblem.py <dir>      only a preview sheet and GIF in <dir>

Drawn like the critters: white pixels on a 30 x 20 grid, saved at 6x and shown at 3 pt a pixel,
so each lands on whole screen pixels. Four frames each, shown 600 ms apart.

Art is drawn with these characters; anything else is empty:
    #  white            +  dim             *  star: white, dim in one frame
    a  frames 0-1      b  frames 2-3      (a slow two-pose sway, like a banner)
    x  frames 0, 2     y  frames 1, 3     (a fast flicker, like a flame)
    0-3  only in that frame                4-7  white, but dark in frame n-4 (a glint passing)
"""

import hashlib
import json
import os
import re
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
APP = HERE.parent / "herdr-app"
OUT = APP / "sprite" / "emblem"
MOD = APP / "mods" / "inbox" / "main.js"
SCALE = 6  # shown at 3 pt per pixel: 6 screen pixels on Retina
W, H, FRAMES = 30, 20, 4

WHITE = (242, 242, 242, 255)
DIM = (242, 242, 242, 110)


class Canvas:
    def __init__(self, i: int):
        self.i, self.img, self.stars = i, Image.new("RGBA", (W, H)), 0

    def put(self, x: int, y: int, tone) -> None:
        if 0 <= x < W and 0 <= y < H:
            self.img.putpixel((x, y), tone)

    def art(self, x0: int, y0: int, rows: list[str]) -> None:
        i = self.i
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                tone = None
                if c == "#":
                    tone = WHITE
                elif c == "+":
                    tone = DIM
                elif c == "*":
                    tone = DIM if (self.stars + i) % 4 == 0 else WHITE
                    self.stars += 1
                elif c in "ab":
                    tone = WHITE if (i < 2) == (c == "a") else None
                elif c in "xy":
                    tone = WHITE if (i % 2 == 0) == (c == "x") else None
                elif c in "0123":
                    tone = WHITE if i == int(c) else None
                elif c in "4567":
                    tone = WHITE if i != int(c) - 4 else None
                if tone:
                    self.put(x0 + x, y0 + y, tone)


def keep(c: Canvas) -> None:
    c.art(0, 0, [
        "..............................",
        "...##.........####a.....*.....",
        "..#....*......####b...........",
        ".##...........##b.............",
        ".##...........#......*........",
        "..#.......#.#.#.#.#...........",
        "...##....*#########.......*...",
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
    ])


def camp(c: Canvas) -> None:
    c.art(0, 0, [
        "..*...........................",
        "..............*.........*.....",
        "......*.......................",
        "............................*.",
        "...................*..........",
    ])
    c.art(0, 7, [  # the tent, its door open
        ".......#......",
        ".......#......",
        "......###.....",
        "......###.....",
        ".....#####....",
        ".....##.##....",
        "....###.###...",
        "....##...##...",
        "...###...###..",
        "...##.....##..",
        "..###.....###.",
        ".####.....####",
    ])
    c.art(17, 3, [  # the fire, two flame poses, sparks going up
        "......2..",
        "..3......",
        ".......1.",
        ".....0...",
        "....xy...",
        "...xxyy..",
        ".y.###.x.",
        ".yx###yx.",
        ".y##.##x.",
        ".##...##.",
        "y##.+.##x",
        ".##.+.##.",
        "..##.##..",
        "#.......#",
        ".###.###.",
        "....#....",
    ])
    c.art(0, 19, ["+.+.+.+.+.+.+.+.+.+.+.+.+.+.+."])


def owl(c: Canvas) -> None:
    c.art(0, 0, [
        "..*...........................",
        "......................*.......",
        "........*.....................",
        "...........................*..",
        "..............................",
        ".*...................*........",
    ])
    c.art(8, 3, [  # black eyes with a glimmer, blinking in frame 3
        ".#..........#.",
        ".##........##.",
        ".############.",
        "##############",
        "##333####333##",
        "#.7...##.7...#",
        "##333####333##",
        "######..######",
        "#######.######",
        ".############.",
        ".#.##.##.##.#.",
        ".############.",
        "..#.##.##.##..",
        "..##########..",
        "...########...",
    ])
    c.art(0, 18, [
        "##############################",
        "....#.#.....+.....#.#.....+...",
    ])
    c.art(11, 17, ["#.#..#.#"])


SCENES = [
    ("keep", "All quiet in the keep", keep),
    ("camp", "The camp sleeps by the fire", camp),
    ("owl", "The owl keeps watch", owl),
]


def frames(draw) -> list[Image.Image]:
    out = []
    for i in range(FRAMES):
        c = Canvas(i)
        draw(c)
        out.append(c.img)
    return out


def preview(dest: Path) -> None:
    dest.mkdir(parents=True, exist_ok=True)
    k, pad, bg, cols = 8, 28, (24, 24, 28, 255), 3
    cw, ch = W * k + 2 * 12, H * k + pad + 12
    rows = (len(SCENES) + cols - 1) // cols
    sheets = []
    for i in range(FRAMES):
        sheet = Image.new("RGBA", (cols * cw, rows * ch), bg)
        d = ImageDraw.Draw(sheet)
        for n, (name, caption, draw) in enumerate(SCENES):
            x, y = n % cols * cw, n // cols * ch
            sheet.alpha_composite(frames(draw)[i].resize((W * k, H * k), Image.NEAREST), (x + 12, y + pad))
            d.text((x + 12, y + 8), f"{n + 1}  {caption}", fill=(200, 200, 200, 255))
        sheets.append(sheet.convert("RGB"))
    sheets[0].save(dest / "emblems.gif", save_all=True, append_images=sheets[1:], duration=600, loop=0)
    sheets[0].save(dest / "emblems-0.png")
    print(f"preview -> {dest}")


def render() -> None:
    version = hashlib.sha1(Path(__file__).read_bytes()).hexdigest()[:8]
    for old in OUT.glob("*"):
        if old.is_dir() and old.name != version:
            shutil.rmtree(old)
    d = OUT / version
    d.mkdir(parents=True, exist_ok=True)
    for name, _, draw in SCENES:
        for i, f in enumerate(frames(draw)):
            f.resize((W * SCALE, H * SCALE), Image.NEAREST).save(d / f"{name}-{i}.png", optimize=True)
    text = MOD.read_text()
    new = re.sub(r'const EMBLEM = "[^"]*";', f'const EMBLEM = "sprite/emblem/{version}";', text)
    scenes = json.dumps([[name, caption] for name, caption, _ in SCENES])
    new = re.sub(r"const SCENES = \[.*\];", f"const SCENES = {scenes};", new)
    if new != text:
        MOD.write_text(new)
        link = Path.home() / ".config" / "herdr-app" / "mods" / "inbox" / "main.js"
        if link.is_symlink():
            os.utime(link, follow_symlinks=False)
    print(f"{len(SCENES)} scenes x {FRAMES} frames -> {d}")


if __name__ == "__main__":
    preview(Path(sys.argv[1])) if len(sys.argv) > 1 else render()
