# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "numpy"]
# ///
"""Critters: the pixel figures that stand for Claude agents in Herdr's sidebar.

    uv run critters/make.py extract <sheet.png>   figures from a sheet on a pixel grid -> figures.json
    uv run critters/make.py render                every state of every figure -> herdr-app/sprite/critters/<version>/
    uv run critters/make.py preview <dir>         filmstrips and an animated contact sheet, to look at

Every figure shares one body plan, which is what lets the parts move on their own:
a head (floating above the body), curled arms either side, a torso, and two one-pixel legs.

    rows 0 .. H-9      head            the arm/torso block starts 8 rows above the feet
    rows H-8 .. H-3    arms + torso    torso = the 6-wide middle band, arms = what is left and right of it
    rows H-2 .. H-1    legs            inside the torso band; anything outside it hangs off the arms

Frames are drawn on a 20x20 canvas and saved at 3x (60 px, for 30 pt rows) and 2x
(40 px, in s/, for 20 pt spots), so each art pixel lands on whole screen pixels on Retina.
"""

import json
import sys
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
FIGURES = HERE / "figures.json"
APP = HERE.parent / "herdr-app"
SPRITES = APP / "sprite" / "critters"
MODS = [APP / "mods" / "peon-agents" / "main.js"]

CANVAS = 20
GROUND = 18  # the row the feet stand on; row 19 is for dust
SCALES = {"": 3, "s/": 2}
FRAMES = {"idle": 60, "working": 8, "blocked": 12, "done": 32}  # keep in step with the peon-agents mod

WHITE = (242, 242, 242, 255)
DUST = (139, 139, 152, 255)
DUST_FAINT = (139, 139, 152, 120)
ALERT = (255, 95, 87, 255)
GOLD = (255, 209, 102, 255)
MINT = (126, 232, 168, 255)
SPARK_COLORS = (GOLD, MINT, GOLD, (255, 255, 255, 255))
DUST_FADED = (139, 139, 152, 60)

PUFF = [
    [(0, 0, DUST), (1, 0, DUST), (0, 1, DUST)],
    [(1, 0, DUST), (2, 0, DUST_FAINT), (1, 1, DUST), (2, 1, DUST_FAINT), (1, 2, DUST_FAINT)],
    [(2, 1, DUST_FAINT), (3, 1, DUST_FADED), (2, 2, DUST_FAINT), (3, 2, DUST_FADED)],
    [(3, 2, DUST_FADED), (4, 3, DUST_FADED)],
]


# ── extract ──────────────────────────────────────────────────────────────────────────

def extract(sheet: str) -> None:
    """Find the pixel grid (pitch and offset where every cell is clearly dark or light),
    read one value per cell, then cut the figures apart on empty rows and columns."""
    import numpy as np

    im = np.asarray(Image.open(sheet).convert("L")).astype(float)
    h, w = im.shape

    def cells(p, ox, oy):
        xs = (ox + p / 2 + np.arange(int((w - ox) / p)) * p).astype(int)
        ys = (oy + p / 2 + np.arange(int((h - oy) / p)) * p).astype(int)
        return im[np.ix_(ys[ys < h], xs[xs < w])]

    best = min(
        ((np.mean(np.minimum(v := cells(p, ox, oy), 255 - v)), p, ox, oy)
         for p in np.arange(4, 16, 0.01) for ox in np.arange(0, p, 1) for oy in np.arange(0, p, 1)),
        key=lambda t: t[0])
    grid = cells(*best[1:]) > 128
    print(f"pitch {best[1]:.3f}, offset {best[2]},{best[3]}, grid {grid.shape[1]}x{grid.shape[0]}")

    def spans(profile):
        out, start = [], None
        for i, v in enumerate(list(profile) + [0]):
            if v and start is None:
                start = i
            elif not v and start is not None:
                out.append([start, i])
                start = None
        return out

    figures = []
    for y0, y1 in spans(grid.sum(1)):
        merged = []
        for s in spans(grid[y0:y1].sum(0)):
            # A figure may have an empty column inside it; figures are at most 16 wide.
            if merged and s[0] - merged[-1][1] <= 1 and s[1] - merged[-1][0] <= 16:
                merged[-1][1] = s[1]
            else:
                merged.append(s)
        for x0, x1 in merged:
            sub = grid[y0:y1, x0:x1]
            rows = np.where(sub.any(1))[0]
            sub = sub[rows.min():rows.max() + 1]
            figures.append(["".join("#" if c else "." for c in r) for r in sub])
    FIGURES.write_text(json.dumps(figures, indent=1))
    print(f"{len(figures)} figures -> {FIGURES}")


# ── anatomy ──────────────────────────────────────────────────────────────────────────

# Figures whose head reaches lower than the body plan says: figure -> rows of head.
# 22 is mostly horned skull, 23 a small imp with a big head, 25 horns over a short body,
# 26 a small bald head on a tall round body.
HEAD_ROWS = {22: 9, 23: 9, 25: 6, 26: 6}
# Figures whose torso is wider than the 6-wide band: figure -> half its width. Without this the
# sides of 26's bare belly would swing along with his arms.
BELLY = {26: 6}
# How much higher an arm swung overhead reaches: figure -> rows. 26's shoulders sit low on his
# round body, so mirrored arms alone would stop under his chin.
REACH = {26: 2}
# Figures that stretch without raising the head: over 26's wide body it looks like it comes off.
STEADY_HEAD = {26}
# Eyes drawn as pixels rather than holes: figure -> pixels, switched off for a blink.
# 1 has one big eye in the middle of its swirly head.
EYES = {1: {(5, 2), (6, 2), (5, 3), (6, 3)}}
# Head pixels that sit on the shoulders, so they stay put when the head moves: figure -> pixels.
# 3 has a point on each shoulder.
STILL = {3: {(0, 6), (11, 6)}}
# A weapon held in the right hand: figure -> which pixels belong to it. It moves stiffly with
# that hand, which then never swings overhead, so the weapon stays upright and in hand.
PROPS = {20: lambda x, y: x >= 10, 21: lambda x, y: x >= 10,
         23: lambda x, y: x >= 9 or y <= 2, 24: lambda x, y: x >= 10}


class Figure:
    def __init__(self, rows: list[str], head_rows: int | None = None, eyes: set | None = None,
                 still: set | None = None, prop=None, belly: int = 3, reach: int = 0):
        self.rows = rows
        self.reach = reach
        self.h, self.w = len(rows), len(rows[0])
        self.head_rows = head_rows or self.h - 8
        # the row the arms hang from (and swing up around)
        self.shoulder = max(self.h - 7, self.head_rows)
        # A head that reaches down to the shoulders carries the arms with it.
        self.arms_on_head = self.head_rows > self.h - 8
        # The body's middle is between the feet: a weapon can make the figure wider on one side.
        feet = [x for x, c in enumerate(rows[-1]) if c == "#"]
        self.cx = cx = (min(feet) + max(feet) + 1) // 2
        band = range(cx - belly, cx + belly)
        self.head, self.torso, self.arm_l, self.arm_r, self.leg_l, self.leg_r = (set() for _ in range(6))
        self.prop = set()
        for y, row in enumerate(rows):
            for x, c in enumerate(row):
                if c != "#":
                    continue
                p = (x, y)
                if prop and prop(x, y):
                    self.prop.add(p)
                elif y < self.head_rows:
                    self.head.add(p)
                elif x not in band:
                    (self.arm_l if x < cx else self.arm_r).add(p)
                elif y < self.h - 2:
                    self.torso.add(p)
                else:
                    (self.leg_l if x < cx else self.leg_r).add(p)
        # Eyes are holes, filled for a blink, unless given as pixels that go dark instead.
        self.still = still or set()
        self.solid_eyes = bool(eyes)
        self.eyes = eyes or self._eyes()
        self.squash_row = self._squash_row()

    def _eyes(self) -> set:
        """Holes of at most 2 pixels enclosed by the head: filling them is a blink."""
        h_rows = self.head_rows
        inside = {(x, y) for y in range(h_rows) for x in range(self.w) if self.rows[y][x] != "#"}
        outside, stack = set(), [p for p in inside if p[0] in (0, self.w - 1) or p[1] == 0]
        while stack:
            p = stack.pop()
            if p in outside or p not in inside:
                continue
            outside.add(p)
            x, y = p
            stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
        holes, seen = set(), set()
        for p in inside - outside:
            if p in seen:
                continue
            comp, stack = set(), [p]
            while stack:
                q = stack.pop()
                if q in comp or q not in inside or q in outside:
                    continue
                comp.add(q)
                x, y = q
                stack += [(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)]
            seen |= comp
            if len(comp) <= 2 and all(y < h_rows - 1 for _, y in comp):
                holes |= comp
        return holes

    def _squash_row(self) -> int | None:
        """A torso row identical to the one below it: dropping it squashes the body
        without breaking a line (resampling would)."""
        for y in range(max(self.h - 7, self.head_rows), self.h - 3):
            if self.rows[y] == self.rows[y + 1]:
                return y
        return None


# ── poses ────────────────────────────────────────────────────────────────────────────

def pose(f: Figure, *, lift=0, head=(0, 0), arm_l=0, arm_r=0, up_l=False, up_r=False,
         plant_l=True, plant_r=True, stride=0, blink=False, squash=False, look=0, knee=0) -> dict:
    """Pixels of one pose, in figure coordinates with the feet on row f.h - 1.

    lift      the whole body (not planted feet) rises this many rows
    head      the head's own (dx, dy) on top of that
    arm_*     an arm's dy; up_* swings it overhead (mirrored onto the shoulder)
    plant_*   that foot stays on the ground and its leg stretches to reach it
    stride    planted feet spread this far sideways (a step)
    squash    drop one doubled torso row (landing)
    look      the eyes move this many pixels sideways within the face
    knee      a foot off the ground rises this much more than the body (a high knee)
    """
    px = {}
    if f.prop and up_r:  # the weapon hand only rises
        up_r, arm_r = False, -1
    drop = f.squash_row if squash and f.squash_row is not None else None

    def row_shift(y):  # rows above a dropped row come down one
        return 1 if drop is not None and y <= drop else 0

    def put(x, y, color=WHITE):
        px[(x, y)] = color

    for x, y in f.head:
        if blink and (x, y) in f.eyes:
            continue
        hx, hy = (0, 0) if (x, y) in f.still else head
        put(x + hx, y - lift + hy + row_shift(y))
    # A drawn eye (solid_eyes) just goes dark for a blink and turns with the head.
    if (blink or look) and not f.solid_eyes:
        for x, y in f.eyes:
            put(x + head[0], y - lift + head[1] + row_shift(y))
    if look and not blink and not f.solid_eyes:
        for x, y in f.eyes:
            px.pop((x + look + head[0], y - lift + head[1] + row_shift(y)), None)
    for x, y in f.torso:
        if y == drop:
            continue
        put(x, y - lift + row_shift(y))

    shoulder = f.shoulder
    carry = head if f.arms_on_head else (0, 0)
    for arm, dy, up in ((f.arm_l, arm_l, up_l), (f.arm_r, arm_r, up_r)):
        for x, y in arm:
            if y == drop:
                continue
            if up:  # mirror the arm about the shoulder row: the curl points up
                y = 2 * shoulder - y - f.reach
            put(x + carry[0], y - lift + dy + carry[1] + row_shift(y if not up else shoulder))
    for x, y in f.prop:
        put(x + carry[0], y - lift + arm_r + carry[1])

    bottom = f.h - 1
    for leg, planted, side in ((f.leg_l, plant_l, -1), (f.leg_r, plant_r, 1)):
        if not leg:
            continue
        xs = sorted({x for x, _ in leg})
        top = min(y for _, y in leg) - lift
        if planted:
            for x in xs:
                for y in range(top, bottom + 1):
                    put(x + (side * stride if y == bottom else 0), y)
        else:
            for x, y in leg:
                put(x, y - lift - knee)
    return px


def place(f: Figure, px: dict, img: Image.Image) -> tuple[int, int]:
    """Draw a pose with its feet on the ground line; returns the figure's offset."""
    ox, oy = CANVAS // 2 - f.cx, GROUND - (f.h - 1)
    for (x, y), c in px.items():
        X, Y = x + ox, y + oy
        if 0 <= X < CANVAS and 0 <= Y < CANVAS:
            img.putpixel((X, Y), c)
    return ox, oy


def dot(img, x, y, color):
    if 0 <= x < CANVAS and 0 <= y < CANVAS and img.getpixel((x, y))[3] == 0:
        img.putpixel((x, y), color)


def sparkle(img, x, y, size, color):
    """A twinkle: 1 = a dot, 2 = a plus, 3 = a long plus with a bright core."""
    if size <= 0:
        return
    dot(img, x, y, (255, 255, 255, 255) if size == 3 else color)
    for r in range(1, size):
        for dx, dy in ((r, 0), (-r, 0), (0, r), (0, -r)):
            dot(img, x + dx, y + dy, color)


# ── states ───────────────────────────────────────────────────────────────────────────
# Each returns one image per frame. `seed` (the figure's index) shifts phases so a row
# of critters never moves in lockstep.

# How many styles each choice has; together 3 x 2 x 3 x 2 x 3 = 108 sets of moves.
STYLES = {"habit": 3, "look": 2, "working": 3, "blocked": 2, "done": 3}


def pick(seed: int, what: str, n: int) -> int:
    """A critter's style for one choice. Its number times 47 (which shares no factor with
    108) walks through every set of moves before repeating one, read as one digit per
    choice: the first 108 critters all differ, each style is used about evenly, and
    neighbours share few styles. A critter's run says nothing about its dance."""
    assert STYLES[what] == n
    code = seed * 47 % 108
    for name, count in STYLES.items():
        if name == what:
            return code % count
        code //= count
    raise KeyError(what)


def idle(f: Figure, seed: int) -> list[Image.Image]:
    """60 frames at 5 per second (12 s): it blinks now and then, looks right, looks left
    (head and eyes turn), and shrugs (shoulders up, head sunk between them). Each critter
    starts at a different frame (see the mods), so they never blink together.
    Critters differ in habit: some look left first, and where others shrug, some stretch
    (arms overhead) and some rise on their toes."""
    habit = pick(seed, "habit", 3)
    shrug = [dict(arm_l=-1, arm_r=-1, head=(0, 1)),           # shoulders up, head sunk
             dict(up_l=True, up_r=True, head=(0, 0 if seed in STEADY_HEAD else -1)),  # a stretch
             dict(lift=1, plant_l=True, plant_r=True)][habit]   # up on its toes
    right, left = dict(head=(1, 0), look=1), dict(head=(-1, 0), look=-1)
    if pick(seed, "look", 2):
        right, left = left, right
    blink = dict(blink=True)
    script = {10: blink, 42: blink}
    script |= {i: right for i in range(20, 28)}                 # look right
    script[24] = dict(right, blink=True)                         # and blink while at it
    script |= {i: left for i in range(30, 38)}                   # look left
    script |= {i: shrug for i in range(46, 52)}                  # shrug
    script |= {55: right, 56: right, 57: left, 58: left}         # quick glance about
    frames = []
    for i in range(FRAMES["idle"]):
        img = Image.new("RGBA", (CANVAS, CANVAS))
        place(f, pose(f, **script.get(i, {})), img)
        frames.append(img)
    return frames


def working(f: Figure, seed: int) -> list[Image.Image]:
    """8 frames at 10 per second: running in place toward us, arms pumping, dust kicked
    out at each footfall."""
    # A stride each side: a foot lands with the arms passing, then the body bobs up one
    # pixel while the other knee comes up high and the opposite arm swings up, held for
    # two frames, and that foot comes down. No squash or head sway: they made it jerky.
    #        lift  left down  right down  arm_l arm_r  knee
    steps = [(0, True, True, 0, 0, 0),       # left foot down, arms passing
             (1, True, False, -1, 1, 1),     # right knee up, left arm up, right arm back
             (1, True, False, -1, 1, 1),
             (1, True, False, -1, 1, 0),     # right foot coming down
             (0, True, True, 0, 0, 0),       # right foot down
             (1, False, True, 1, -1, 1),
             (1, False, True, 1, -1, 1),
             (1, False, True, 1, -1, 0)]
    # Critters run in their own style: arms pumping (as above), high knees, or arms
    # flailing overhead in a hurry.
    style = pick(seed, "working", 3)
    frames = []
    for i, (lift, pl, pr, al, ar, knee) in enumerate(steps):
        img = Image.new("RGBA", (CANVAS, CANVAS))
        extra = {}
        if style == 1:
            knee *= 2
        elif style == 2 and al:
            extra = dict(up_l=al < 0, up_r=ar < 0)
            al, ar = (0 if al < 0 else al), (0 if ar < 0 else ar)
        ox, oy = place(f, pose(f, lift=lift, plant_l=pl, plant_r=pr, arm_l=al, arm_r=ar,
                               knee=knee, **extra), img)
        # Each foot, as it lands, kicks up dust on its own side only: a puff that billows out
        # along the ground and fades over three frames, and a spray of specks underneath.
        # Flat on the ground, so it never stacks under a hanging arm like a longer arm.
        # The puff starts right against the outside of the landing foot.
        legs = sorted({x for x, _ in f.leg_l | f.leg_r}) or [f.w // 2]
        for side, edge, landed in ((-1, legs[0] + ox - 1, 0), (1, legs[-1] + ox + 1, 4)):
            stage = (i - landed) % 8
            if stage >= len(PUFF):
                continue
            for dx, dy, color in PUFF[stage]:
                dot(img, edge + side * dx, GROUND - (dy >= 2 and dx >= 3), color)
            # and one little speck on the inside of the landing foot
            leg = f.leg_l if side < 0 else f.leg_r
            if leg and stage < 3:
                inner = (max(x for x, _ in leg) + 1 if side < 0 else min(x for x, _ in leg) - 1) + ox
                dot(img, inner, GROUND, (DUST, DUST, DUST_FAINT)[stage])
                if stage:  # it kicks a second speck up and inward
                    dot(img, inner - side, GROUND - 1, (None, DUST, DUST_FAINT)[stage])
            # The spray starts right under the landing leg and creeps outward.
            spray = {0: (0, DUST), 1: (1, DUST_FAINT), 2: (2, DUST_FADED)}.get(stage)
            if spray and leg:
                reach, color = spray
                foot = (min if side < 0 else max)(x for x, _ in leg) + ox
                dot(img, foot + side * reach, GROUND + 1, color)
                if reach:
                    dot(img, foot + side * (reach - 1), GROUND + 1, DUST_FADED)
        frames.append(img)
    return frames


def alert_x(f: Figure) -> int:
    """Where the ! goes: over the right shoulder, or the left one when a weapon is there."""
    return 1 if f.prop else CANVAS - 2 if f.w < 16 else CANVAS - 1


def blocked(f: Figure, seed: int) -> list[Image.Image]:
    """12 frames at 10 per second: hopping up and down with both arms waving overhead,
    a squash on every landing, and a red ! blinking over its shoulder. Every other
    critter instead bobs on the spot, waving one arm overhead."""
    bob = pick(seed, "blocked", 2)
    hop = [0, 1, 2, 3, 3, 2, 1, 0, 0, 1, 1, 0] if not bob else [0, 1, 1, 0] * 3
    frames = []
    for i, lift in enumerate(hop):
        img = Image.new("RGBA", (CANVAS, CANVAS))
        if bob:
            arm = i % 2 == 0  # one arm up, flapping
            ox, oy = place(f, pose(f, lift=lift, up_r=True, arm_r=-1 if arm else 0,
                                   plant_l=True, plant_r=True, squash=i % 4 == 3), img)
            if i % 6 < 4:
                x = alert_x(f)
                for y in (1, 2, 3):
                    img.putpixel((x, y), ALERT)
                img.putpixel((x, 5), ALERT)
            frames.append(img)
            continue
        wave = i % 4 < 2
        landing = i in (7, 11)
        ox, oy = place(f, pose(f, lift=lift, up_l=wave, up_r=not wave, arm_l=0 if wave else -1,
                               arm_r=-1 if wave else 0, plant_l=lift == 0, plant_r=lift == 0,
                               squash=landing), img)
        if landing:  # impact lines either side of the feet
            dot(img, ox - 1, GROUND, DUST); dot(img, ox + f.w, GROUND, DUST)
        if i % 6 < 4:  # the !
            x = alert_x(f)
            for y in (1, 2, 3):
                img.putpixel((x, y), ALERT)
            img.putpixel((x, 5), ALERT)
        frames.append(img)
    return frames


def done(f: Figure, seed: int) -> list[Image.Image]:
    """32 frames at 10 per second, an easy groove while sparkles twinkle: it sways left
    with the right arm up, right with the left arm up, once more left, then both arms up.
    It keeps facing us, eyes open. One soft bounce per beat.
    Not every critter dances alike: some hop with both arms up, some wave one arm and
    then the other while stepping side to side."""
    L, R, BOTH = dict(up_r=True), dict(up_l=True), dict(up_l=True, up_r=True)
    bounce = [0, 0, 1, 1, 1, 0, 0, 0]  # one beat: dip, rise, hold, settle
    beats = [[(-1, L), (1, R), (-1, L), (0, BOTH)],
             [(0, BOTH)] * 4,
             [(0, L), (1, L), (0, R), (-1, R)]][dance := pick(seed, "done", 3)]
    if dance == 1:
        bounce = [0, 1, 2, 2, 1, 0, 0, 0]  # a proper hop
    moves = [(hips, lift, dict(move, squash=k == 0))
             for hips, move in beats for k, lift in enumerate(bounce)]
    twinkle = [1, 2, 3, 2, 1, 0, 0, 0]  # one sparkle's life
    # far enough from the edges that a full sparkle (2 pixels each way) fits on the canvas
    spots = [(2, 3), (CANVAS - 3, 2), (2, 10), (CANVAS - 3, 9), (5, 2), (CANVAS - 5, 12)]
    frames = []
    for i, (hips, bounce, move) in enumerate(moves):
        img = Image.new("RGBA", (CANVAS, CANVAS))
        body = pose(f, lift=bounce, **move)
        place(f, {(x + hips, y): c for (x, y), c in body.items()}, img)
        for k, (x, y) in enumerate(spots):
            life = twinkle[(i + k * 3 + seed) % len(twinkle)]
            sparkle(img, x, y, life, SPARK_COLORS[k % len(SPARK_COLORS)])
        frames.append(img)
    return frames


STATES = {"idle": idle, "working": working, "blocked": blocked, "done": done}


# ── output ───────────────────────────────────────────────────────────────────────────

def figures() -> list[Figure]:
    return [Figure(rows, HEAD_ROWS.get(n), EYES.get(n), STILL.get(n), PROPS.get(n), BELLY.get(n, 3), REACH.get(n, 0)) for n, rows in enumerate(json.loads(FIGURES.read_text()))]


def render() -> None:
    """Frames go to a folder named after a hash of the art and this script, and the mods
    are pointed at it: Herdr caches images by path, so a re-render under the old names
    would not show until a restart."""
    import hashlib
    import os
    import re
    import shutil

    version = hashlib.sha1(FIGURES.read_bytes() + Path(__file__).read_bytes()).hexdigest()[:8]
    OUT = SPRITES / version
    for old in SPRITES.glob("*"):
        if old.is_dir() and old.name != version:
            shutil.rmtree(old)
    figs = figures()
    for n, f in enumerate(figs):
        for state, make in STATES.items():
            frames = make(f, n)
            assert len(frames) == FRAMES[state], (state, len(frames))
            for sub, k in SCALES.items():
                d = OUT / f"{n:02d}" / sub
                d.mkdir(parents=True, exist_ok=True)
                for i, img in enumerate(frames):
                    img.resize((CANVAS * k, CANVAS * k), Image.NEAREST).save(d / f"{state}-{i}.png", optimize=True)
    # The tab and pane-header icon: the first figure, standing.
    idle(figs[0], 0)[0].resize((CANVAS * 2, CANVAS * 2), Image.NEAREST).save(SPRITES / "icon.png")
    for mod in MODS:
        text = mod.read_text()
        new = re.sub(r'const SPRITES = "[^"]*";', f'const SPRITES = "sprite/critters/{version}";', text)
        new = re.sub(r"const CRITTERS = \d+;", f"const CRITTERS = {len(figs)};", new)
        if new != text:
            mod.write_text(new)
            # Herdr watches the installed links, not these files: touch the link to reload.
            link = Path.home() / ".config" / "herdr-app" / "mods" / mod.parent.name / "main.js"
            if link.is_symlink():
                os.utime(link, follow_symlinks=False)
    print(f"{len(figs)} critters x {sum(FRAMES.values())} frames x {len(SCALES)} sizes -> {OUT}")


def preview(dest: str) -> None:
    """One filmstrip per state (rows: critters, columns: frames) and an animated sheet
    (rows: critters, columns: states) on the sidebar's colour."""
    out = Path(dest)
    out.mkdir(parents=True, exist_ok=True)
    figs = figures()
    bg, k, gap = (24, 24, 28, 255), 4, 4
    cell = CANVAS * k + gap
    for state, make in STATES.items():
        n = FRAMES[state]
        sheet = Image.new("RGBA", (n * cell, len(figs) * cell), bg)
        for r, f in enumerate(figs):
            for c, img in enumerate(make(f, r)):
                sheet.alpha_composite(img.resize((CANVAS * k, CANVAS * k), Image.NEAREST), (c * cell, r * cell))
        sheet.save(out / f"strip-{state}.png")
    # animated: 120 frames of 100 ms; idle steps every 2nd frame like in the app
    k = 3
    cell = CANVAS * k + gap
    cols = list(STATES)
    all_frames = {(r, s): STATES[s](f, r) for r, f in enumerate(figs) for s in cols}
    # a number over each column, counting from 1, so critters can be named in a chat
    from PIL import ImageDraw, ImageFont
    try:
        font = ImageFont.truetype("Menlo.ttc", 14)
    except OSError:
        font = ImageFont.load_default()
    top = 20
    header = Image.new("RGBA", (len(figs) * cell, len(cols) * cell + top), bg)
    draw = ImageDraw.Draw(header)
    for r in range(len(figs)):
        draw.text((r * cell + CANVAS * k // 2, top // 2 + 2), str(r + 1), font=font,
                  fill=(160, 160, 170, 255), anchor="mm")
    shots = []
    for t in range(120):
        sheet = header.copy()
        for r in range(len(figs)):
            for c, s in enumerate(cols):
                fr = all_frames[(r, s)]
                i = ((t // 2) + r * 5) % len(fr) if s == "idle" else (t + r * 3) % len(fr)
                sheet.alpha_composite(fr[i].resize((CANVAS * k, CANVAS * k), Image.NEAREST), (r * cell, top + c * cell))
        shots.append(sheet.convert("RGB"))
    shots[0].save(out / "critters.gif", save_all=True, append_images=shots[1:], duration=100, loop=0)
    print(f"previews -> {out}")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else ""
    if cmd == "extract" and len(sys.argv) == 3:
        extract(sys.argv[2])
    elif cmd == "render":
        render()
    elif cmd == "preview" and len(sys.argv) == 3:
        preview(sys.argv[2])
    else:
        sys.exit(__doc__)
