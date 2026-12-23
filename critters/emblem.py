# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow"]
# ///
"""The Inbox's empty state: small fantasy scenes, one at a time, in the critters' style.

    uv run critters/emblem.py            frames -> herdr-app/sprite/emblem/<version>/, and the inbox mod pointed at them
    uv run critters/emblem.py <dir>      only a preview sheet and GIF in <dir>

Drawn like the critters: white pixels on a 40 x 26 grid, saved at 6x and shown at 3 pt a pixel,
so each lands on whole screen pixels. Four poses each, and over them the outline breathes like
the camp's tags: eight frames, one per beat of the kit's clock (260 ms).

Art is drawn with these characters; anything else is empty:
    #  white            +  dim             *  star: white, dim in one pose
    a  poses 0-1       b  poses 2-3       (a slow two-pose sway, like a banner)
    x  poses 0, 2      y  poses 1, 3      (a fast flicker, like a flame)
    0-3  only in that pose                 4-7  white, but dark in pose n-4 (a glint passing)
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
W, H = 40, 26
POSES = 4  # the poses a scene is drawn in
WOBBLE = (0, 1, 2, 0, 1, 2, 0, 1)  # each frame's breathing beat; a pose lasts two frames
FRAMES = len(WOBBLE)
WOBBLES = 6  # outline pixels that change in a beat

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
    # to a black line in pose 3. A small grey beak below them.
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


def cut(c: Canvas, pts) -> None:
    """Empties the pixels around pts, so what is drawn there next stands off what is behind it."""
    for x, y in pts:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                c.put(x + dx, y + dy, (0, 0, 0, 0))


def sky(c: Canvas, *stars: tuple[int, int]) -> None:
    for x, y in stars:
        c.art(x, y, ["*"])


def flock(c: Canvas) -> None:
    sky(c, (4, 2), (13, 1), (20, 4), (26, 1), (9, 5), (37, 10))
    c.art(30, 1, ["..####..", "....###.", ".....###", ".....###", ".....###", "....###.", "..####.."])
    c.art(3, 9, [  # a ewe, her face set off by a dark line
        ".....###.###........",
        "...###########......",
        "..#############.....",
        ".#############......",
        ".############.####..",
        "############.######.",
        "############.###.###",
        "############.#######",
        ".############.#####.",
        ".#############.###..",
        "..#############.....",
        "...###########......",
        "....##.....##.......",
        "....##.....##.......",
        "....##.....##.......",
    ])
    if c.i == 0:  # her lamb looks up at her, its tail wagging
        lamb = [
            "....##.##......",
            "..########.....",
            "a#########.##..",
            "b########.####.",
            ".########.##.##",
            ".########.#####",
            ".#########.##..",
            "..#######......",
            "...#...#.......",
        ]
    else:  # then grazes: the face set low in the wool, only the muzzle nibbling
        lamb = [
            "....##.##......",
            "..########.....",
            "a##########....",
            "b###########...",
            ".#########.....",
            ".########.###..",
            ".########.####.",
            "..######.##.##.",
            "...#...#.#####.",
        ]
    nibble = ["...#...#..####.", "...#...#......." if c.i == 2 else "...#...#...##.."]
    c.art(1, 13, lamb + (nibble if c.i else ["...#...#......."] * 2), flip=True)
    c.art(0, 24, ["#" * W, "..++......+.....++.......+......++....+."])
    c.art(0, 22, ["#.#", ".#."])
    c.art(21, 22, ["#.#", ".#."])


def ship(c: Canvas) -> None:
    sky(c, (2, 3), (5, 8), (33, 2), (37, 6), (29, 5), (35, 11), (1, 13))
    c.art(8, 0, [  # two masts, their pennants stirring, full sails
        "........###a............",
        "........##b.....##a.....",
        "........#.......#b......",
        "....########....#.......",
        "...##########.######....",
        "...##########.#######...",
        "...##########.#######...",
        "....########..######....",
        "........#.......#.......",
        "..###########.#######...",
        ".############.########..",
        ".############.########..",
        ".############.########..",
        "..##########..#######...",
        "........#.......#.......",
        "##......#.......#....###",
        "####....#.......#..####.",
        "#######################.",
        ".#####################..",
        ".###.###.###.###.####...",
        "..##################....",
        "...################.....",
    ])
    for y, off, way, tone in ((22, 0, 1, WHITE), (23, 4, -1, DIM), (25, 2, 1, DIM)):  # the swell
        for x in range(W):
            if (x + off + way * 2 * c.i) % 8 < 4 and not (y == 22 and 11 <= x <= 26):
                c.put(x, y, tone)
    c.art(0, 24, ["#" * W])


def mushroom(c: Canvas) -> None:
    sky(c, (3, 4), (8, 1), (34, 2), (37, 8), (31, 6), (5, 10))
    c.art(24, 0, ["..0.1.", ".3.0..", "..2.3.", "..1.2."])  # smoke from the chimney
    c.art(9, 3, [  # the cap, spotted, with a chimney
        "................##....",
        ".......########.##....",
        ".....#############....",
        "...######..########...",
        "..######....########..",
        ".#######....#########.",
        ".##..####..#####..###.",
        "##....#########....###",
        "##....#########....###",
        "###..####..#####..####",
        "########....##########",
        ".########..##########.",
        "...++++++++++++++++...",
        ".....############.....",
        ".....#####...####.....",
        ".....#.##.....###.....",
        "....#...#.....####....",
        "....#...#.....####....",
        "....#####...+.####....",
        "....#####.....####....",
        "....#####.....####....",
    ])
    c.art(1, 17, [".####.", "##.###", "###.##", "######", "..##..", "..##..", "..##.."])
    c.art(33, 19, [".###.", "##.##", "#####", "..#..", "..#.."])
    c.art(0, 24, ["#" * W, ".+...+....+....+.+.+...+....+...+....+.."])


def windmill(c: Canvas) -> None:
    sky(c, (2, 2), (6, 7), (33, 1), (37, 5), (31, 9), (3, 13))
    c.art(11, 10, [  # the tower, up to the hub
        "....##########....",
        "...############...",
        "...############...",
        "...############...",
        "..##############..",
        "..##############..",
        "..##.########.##..",
        "..##.########.##..",
        ".################.",
        ".######....######.",
        ".#####......#####.",
        "######......######",
        "######......######",
        "######......######",
    ])
    # The sails, a sixteenth of a turn a pose, so four poses bring each arm to the
    # next one's place: one arm, its cloth on the leading side, turned four times about the hub.
    line, cloth = [
        (lambda r: (r, 0), (0, 1)),
        (lambda r: (r, r // 2), (0, 1)),
        (lambda r: (r, r), (0, 1)),
        (lambda r: (r // 2, r), (-1, 0)),
    ][c.i]
    reach = 7 if c.i == 2 else 8 if c.i else 9
    arm = [line(r) for r in range(reach)]
    arm += [(x + cloth[0], y + cloth[1]) for x, y in arm[3:]]
    pts = [p for x, y in arm for p in ((x, y), (-y, x), (-x, -y), (y, -x))]
    pts = [(20 + x, 9 + y) for x, y in pts]
    cut(c, pts)
    for x, y in pts:
        c.put(x, y, WHITE)
    c.art(0, 20, ["#.#.#.#.#.", "##########", "#.#.#.#.#.", "#.#.#.#.#."])
    c.art(31, 20, ["a.a.a.a.a", ".b.b.b.b.", "#.#.#.#.#", "#########"])  # wheat, swaying
    c.art(0, 24, ["#" * W, "...+....+......+...+.....+....+....+...."])


def dragon(c: Canvas) -> None:
    sky(c, (12, 1), (7, 4), (36, 2), (31, 1), (38, 9))
    c.art(0, 5, ["..3..", ".2...", "..1..", ".0..."])  # its breath, going up
    c.art(13, 2, [  # curled up asleep: a ridged back, a wing folded over it, the tail round its side
        ".........#...............",
        ".........##..............",
        ".........###...#.........",
        "........######.##........",
        ".......###########.......",
        "....#.#############......",
        "...##.##############.....",
        "..###.###############....",
        ".####.####.####.#####....",
        ".####.###...##...###.##..",
        "######.#..#.#..#..#.####.",
        "########.###.####.######.",
        "########################.",
        "####################...##",
        "##################..#.###",
        "#################.######.",
        "################.######..",
    ])
    head = [
        "..........#...#...",
        "..........##..##..",
        "..........#######.",
        ".........#########",
        ".##.....###...####",
        "##################",
        "#.################",
        "##################",
        ".#.#.#.#.#########",
        ".################.",
        "..#############...",
    ]
    cut(c, [(2 + x, 8 + y) for y, r in enumerate(head) for x, ch in enumerate(r) if ch == "#"])
    c.art(2, 8, head)
    c.art(0, 19, [  # the hoard, a glint passing over it
        "......++.+0+.+++++.+..............+.....",
        "....+++1++++.++2+++.++++.+++3++.++++....",
        "..++0++.++++++.++++1+++.+++++.++0++++...",
        ".++++++3++.+++++2++++++.++1+++++.++++3+.",
        "+++.++++++1+++.+++++0++++++.+++2+++.++++",
        "++2+++.+++++++3+++.+++++1+++++.++++0+++.",
        "++++++++++++++++++++++++++++++++++++++++",
    ])


SCENES = [
    ("keep", "All quiet in the keep", keep),
    ("camp", "The camp sleeps by the fire", camp),
    ("owl", "Something keeps watch", owl),
    ("flock", "The flock is counted", flock),
    ("ship", "Fair winds, nothing to report", ship),
    ("mushroom", "Somebody left the kettle on", mushroom),
    ("windmill", "The mill turns by itself", windmill),
    ("dragon", "Let sleeping dragons lie", dragon),
]


def wobble(img: Image.Image, beat: int, seed: str) -> None:
    """The kit's breathing (boil() in herdr-app/kit/pixel.js) for a scene: in beats 1 and 2 a few
    outline pixels change, a corner rounding off or a notch filling in. Stars, thin lines and
    everything inside a shape stay put. Pixels are picked by a hash of their place, so the same
    ones change in every pose."""
    if beat == 0:
        return
    white = {(x, y) for x in range(W) for y in range(H) if img.getpixel((x, y)) == WHITE}
    empty = {(x, y) for x in range(-1, W + 1) for y in range(-1, H + 1)
             if not (0 <= x < W and 0 <= y < H and img.getpixel((x, y))[3])}
    outside, todo = set(), [(-1, -1)]
    while todo:
        x, y = todo.pop()
        if (x, y) in empty and (x, y) not in outside:
            outside.add((x, y))
            todo += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
    spots = []
    for x in range(W):
        for y in range(H - 2):  # the ground stays level
            for ax, ay in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
                out, held = {(x + ax, y), (x, y + ay)}, {(x - ax, y), (x, y - ay), (x - ax, y - ay)}
                if (x, y) in white and out <= outside and held <= white:
                    spots.append((x, y, (0, 0, 0, 0)))
                elif (x, y) in outside and out | {(x + ax, y + ay)} <= white:
                    spots.append((x, y, WHITE))
    spots.sort(key=lambda s: hashlib.sha1(f"{seed}:{beat}:{s[0]}:{s[1]}".encode()).digest())
    taken = []
    for x, y, tone in spots:
        if len(taken) == WOBBLES:
            break
        if all(abs(x - u) + abs(y - v) > 5 for u, v in taken):  # spread over the picture
            taken.append((x, y))
            img.putpixel((x, y), tone)


def frames(draw, k: int) -> list[Image.Image]:
    """The scene's frames at k screen pixels a grid pixel."""
    out = []
    for i in range(FRAMES):
        c = Canvas(i * POSES // FRAMES)
        draw(c)
        wobble(c.img, WOBBLE[i], draw.__name__)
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
    sheets[0].save(dest / "emblems.gif", save_all=True, append_images=sheets[1:], duration=260, loop=0)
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
