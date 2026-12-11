# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""The Inbox's empty state: small fantasy scenes, one at a time, in the critters' style.

    uv run critters/emblem.py            frames -> herdr-app/sprite/emblem/<version>/, and the inbox mod pointed at them
    uv run critters/emblem.py <dir>      only a preview sheet and GIF in <dir>

Drawn like the critters: white pixels on a 40 x 26 grid, saved at 6x and shown at 3 pt a pixel,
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
W, H, FRAMES = 40, 26, 4

WHITE = (242, 242, 242, 255)
DIM = (242, 242, 242, 110)


class Canvas:
    def __init__(self, i: int):
        self.i, self.img, self.stars = i, Image.new("RGBA", (W, H)), 0
        self.fine = []  # (x, y, w, h, tone) in grid units, drawn after scaling: half pixels

    def half(self, x: float, y: float, w: float, h: float, tone) -> None:
        self.fine.append((x, y, w, h, tone))

    def put(self, x: int, y: int, tone) -> None:
        if 0 <= x < W and 0 <= y < H:
            self.img.putpixel((x, y), tone)

    def art(self, x0: int, y0: int, rows: list[str], flip: bool = False) -> None:
        """Draws rows at x0, y0; flip mirrors them onto the other half of the canvas."""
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
                    self.put(W - 1 - (x0 + x) if flip else x0 + x, y0 + y, tone)


def sym(half: list[str]) -> list[str]:
    """Rows mirrored around their right edge: half of something symmetric, made whole."""
    return [r + r[::-1] for r in half]


def keep(c: Canvas) -> None:
    c.art(0, 0, [
        "........................................",
        "...........*..................*.........",
        "...###.................................*",
        "..##..............................*.....",
        ".##......*..............................",
        ".##.....................................",
        ".##..............................*......",
        "..##....................................",
        "...###..................................",
    ])
    c.art(13, 2, [  # the tower, its banner stirring
        "......####a...",
        "......####b...",
        "......##b.....",
        "......#.......",
        "......#.......",
        "##.##.##.##.##",
        "##############",
        ".############.",
        "..##########..",
        "..####..####..",
        "..###....###..",
        "..###....###..",
        "..##########..",
        "..##.#######..",
        "..########.#..",
        "..##########..",
        "..####..####..",
        "..###....###..",
        "..###+..+###..",
        "..###++++###..",
        "..###+..+###..",
        "..###++++###..",
        "..###+..+###..",
    ])
    wing = [  # a turret and a wall, drawn once and mirrored
        "#.##.#.......",
        "######.......",
        "##.###.......",
        "##.####.#.#.#",
        "##.##########",
        "#############",
        "#########.###",
        "####.####.###",
        "#########.###",
        "##.##########",
        "#############",
        "#######.#####",
        "#############",
        "#############",
    ]
    c.art(1, 11, wing)
    c.art(1, 11, wing, flip=True)
    c.art(0, 25, ["#" * W])


def camp(c: Canvas) -> None:
    c.art(0, 0, [
        "..*.....................................",
        "..............*.........*...........*...",
        "......*.................................",
        "............................*...........",
        "...................*..................*.",
        ".*......................................",
        "..........*.............................",
    ])
    c.art(1, 10, [  # the tent, its door open on a bedroll
        "........#........",
        "........#........",
        ".......###.......",
        "......#####......",
        "......##.##......",
        ".....###.###.....",
        ".....##...##.....",
        "....###...###....",
        "....##.....##....",
        "...###.....###...",
        "...##.......##...",
        "..###.......###..",
        "..##..+++++..##..",
        ".###.+++++++.###.",
        "####.........####",
    ])
    c.art(19, 9, [  # the fire, two flame poses, sparks going up, a ring of stones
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
        "+#+...+#+",
    ])
    c.art(29, 13, [  # two pines
        "...#...",
        "..###..",
        ".#####.",
        "..###..",
        ".#####.",
        "#######",
        "..###..",
        ".#####.",
        "#######",
        "...#...",
        "...#...",
        "...#...",
    ])
    c.art(37, 18, [
        ".#.",
        ".#.",
        "###",
        ".#.",
        "###",
        ".#.",
        ".#.",
    ])
    c.art(0, 25, ["+.+.+.+.+.+.+.+.+.+.+.+.+.+.+.+.+.+.+.+."])


def owl(c: Canvas) -> None:
    c.art(0, 0, [
        "..*.....................................",
        ".........*..............................",
        "........................................",
        "...*....................................",
        "........................................",
        ".......*................................",
        ".*......................................",
        "...........................*............",
    ])
    c.art(30, 1, [  # a thin crescent
        "...####..",
        ".....###.",
        "......###",
        "......###",
        "......###",
        "......###",
        "......###",
        ".....###.",
        "...####..",
    ])
    shape = [  # a snowy owl, with sharp ears: a round head, a speckled body, feathered feet
        "..#............#..",
        "..##..........##..",
        "..###.######.###..",
        "..##############..",
        ".################.",
        ".################.",
        ".################.",
        ".################.",
        "..##############..",
        "...############...",
        "..##############..",
        ".################.",
        "#.###..#########.#",
        "#.#######..#####.#",
        "#.##..#######..#.#",
        "#.#####..#######.#",
        "#.###..######..#.#",
        ".#.############.#.",
        "..##############..",
        "...############...",
        "...####....####...",
        "...#.#.#..#.#.#...",
    ]
    c.art(11, 1, shape)
    # Round black eyes, the same shape, each with a glimmer at the same spot; a slow blink
    # to a black line in frame 3. A small grey beak below them.
    for ex, rows in ((14, [".###.", "#####", "#####", ".###."]), (21, [".###.", "#####", "#####", ".###."])):
        if c.i == 3:
            rows = [".....", ".....", "#####", "....."]
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch == "#" and not (c.i != 3 and (x, y) == (1, 1)):
                    c.put(ex + x, 6 + y, (0, 0, 0, 0))
    for x in (19, 20):  # the beak, coming to a point half a pixel wide
        c.put(x, 10, DIM)
    c.half(19.5, 11, 1, 0.5, (110, 110, 112, 255))
    c.art(0, 21, [  # a bare branch, its twigs curling up
        "#.....................................#.",
        ".#...................................#..",
        "########################################",
        "...+..#..+.....#.....+....#...+...#..+..",
    ])
    for x in range(W):  # mist drifting through
        for y, off in ((19, 0), (20, 5)):
            if (x + off - 2 * c.i * (1 if y == 19 else -1)) % 10 < 4 and c.img.getpixel((x, y))[3] == 0:
                c.put(x, y, DIM)


SCENES = [
    ("keep", "All quiet in the keep", keep),
    ("camp", "The camp sleeps by the fire", camp),
    ("owl", "Something keeps watch", owl),
]


def frames(draw, k: int) -> list[Image.Image]:
    """The scene's frames at k screen pixels a grid pixel."""
    out = []
    for i in range(FRAMES):
        c = Canvas(i)
        draw(c)
        img = c.img.resize((W * k, H * k), Image.NEAREST)
        for x, y, w, h, tone in c.fine:
            ImageDraw.Draw(img).rectangle((x * k, y * k, (x + w) * k - 1, (y + h) * k - 1), fill=tone)
        out.append(img)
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
            sheet.alpha_composite(frames(draw, k)[i], (x + 12, y + pad))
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
        for i, f in enumerate(frames(draw, SCALE)):
            f.save(d / f"{name}-{i}.png", optimize=True)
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
