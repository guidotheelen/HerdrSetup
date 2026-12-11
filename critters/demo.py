# /// script
# requires-python = ">=3.11"
# dependencies = ["pillow", "numpy"]
# ///
"""A GIF of Herdr's agents list with the critters in every state, to show people.

    uv run critters/demo.py [out.gif]      default: critters/demo.gif

Drawn like the sidebar at 2x (a Retina screenshot), with made-up projects. The critters
are the real frames from make.py, at the app's own speeds: 10 frames a second, idle 5.
"""

import importlib.util
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("make", HERE / "make.py")
make = importlib.util.module_from_spec(spec)
spec.loader.exec_module(make)

FONT = "/System/Library/Fonts/SFNS.ttf"
W = 680
BG = (20, 20, 24)
ROW_ON = (38, 38, 43)
TEXT = (236, 236, 240)
MUTED = (140, 140, 148)
DIM = (112, 112, 120)
HEADS = {"blocked": ("Needs you", (240, 118, 102)), "working": ("Working", (229, 192, 123)),
         "done": ("Done", (110, 170, 240)), "idle": ("Idle", (128, 128, 136))}
ALERT_BG, ALERT = (86, 34, 34), (240, 110, 100)

# (state, critter, project, task, when)
ROWS = [
    ("blocked", 14, "checkout-api", "Run the database migration?", "2m"),
    ("working", 4, "design-system", "Refactor button tokens", "<1m"),
    ("working", 11, "mobile-app", "Fix iOS push notifications", "4m"),
    ("working", 13, "data-pipeline", "Backfill March events", "12m"),
    ("done", 17, "docs-site", "Write the onboarding guide", "1m"),
    ("done", 12, "billing", "Invoice PDF export", "6m"),
    ("idle", 10, "auth-service", "Rotate signing keys", "25m"),
    ("idle", 15, "search", "Tune ranking weights", "1h"),
    ("idle", 16, "infra", "Upgrade Postgres to 17", "3h"),
    ("idle", 5, "analytics", "Weekly report queries", "5h"),
    ("idle", 0, "website", "New pricing page", "9h"),
]
FOCUSED = "design-system"
TICKS = 120  # 12 s at 100 ms: one whole idle loop


def font(size, weight="Regular"):
    f = ImageFont.truetype(FONT, size)
    f.set_variation_by_name(weight)
    return f


def fit(draw, text, f, width):
    if draw.textlength(text, font=f) <= width:
        return text
    while text and draw.textlength(text + "…", font=f) > width:
        text = text[:-1]
    return text.rstrip() + "…"


def layout():
    """Where everything goes: (kind, y, data), and the total height."""
    items, y, last = [("title", 26, None)], 84, None
    for row in ROWS:
        if row[0] != last:
            if last is not None:
                y += 12
            count = sum(r[0] == row[0] for r in ROWS)
            items.append(("group", y, (row[0], count)))
            y += 40
            last = row[0]
        items.append(("row", y, row))
        y += 60
    return items, y + 24


def background(items, height):
    img = Image.new("RGB", (W, height), BG)
    d = ImageDraw.Draw(img)
    title, group, name_f, task_f, when_f = font(22, "Medium"), font(21, "Medium"), font(24, "Semibold"), font(23), font(21)
    for kind, y, data in items:
        if kind == "title":
            d.text((18, y), "Agents", font=title, fill=MUTED)
            cx, cy = W - 42, y + 14  # the history clock
            d.ellipse((cx - 11, cy - 11, cx + 11, cy + 11), outline=MUTED, width=2)
            d.line((cx, cy - 6, cx, cy, cx + 5, cy + 3), fill=MUTED, width=2)
        elif kind == "group":
            label, color = HEADS[data[0]]
            d.text((18, y), label, font=group, fill=color)
            d.text((18 + d.textlength(label, font=group) + 12, y), str(data[1]), font=group, fill=DIM)
        else:
            state, _, project, task, when = data
            if project == FOCUSED:
                d.rounded_rectangle((4, y - 4, W - 16, y + 56), radius=14, fill=ROW_ON)
            right = W - 48
            if state == "blocked":  # the red ! chip
                d.rounded_rectangle((right - 2, y + 13, right + 24, y + 41), radius=6, fill=ALERT_BG)
                d.text((right + 11, y + 27), "!", font=font(20, "Bold"), fill=ALERT, anchor="mm")
                right -= 18
            d.text((right, y + 27), when, font=when_f, fill=DIM, anchor="rm")
            x = 96
            name_color = MUTED if state == "idle" else TEXT
            d.text((x, y + 27), project, font=name_f, fill=name_color, anchor="lm")
            x += d.textlength(project, font=name_f) + 10
            room = right - d.textlength(when, font=when_f) - 24 - x
            d.text((x, y + 27), fit(d, f"· {task}", task_f, room), font=task_f, fill=MUTED, anchor="lm")
    return img


def main(out: Path) -> None:
    figs = make.figures()
    items, height = layout()
    bg = background(items, height)
    loops = {(state, n): make.STATES[state](figs[n], n) for state, n, *_ in ROWS}
    frames = []
    for t in range(TICKS):
        img = bg.copy()
        for kind, y, data in items:
            if kind != "row":
                continue
            state, n = data[0], data[1]
            loop = loops[(state, n)]
            i = (t // 2 + n * 5) % len(loop) if state == "idle" else (t + n * 3) % len(loop)
            sprite = loop[i].resize((60, 60), Image.NEAREST)
            img.paste(sprite, (18, y - 3), sprite)
        frames.append(img)
    # One palette for every frame, built from a few of them, so colours never shift.
    sample = Image.new("RGB", (W, height * 4))
    for k, t in enumerate((0, 3, 7, 11)):
        sample.paste(frames[t], (0, height * k))
    palette = sample.quantize(colors=255, method=Image.Quantize.MEDIANCUT)
    gif = [f.quantize(palette=palette, dither=Image.Dither.NONE) for f in frames]
    gif[0].save(out, save_all=True, append_images=gif[1:], duration=100, loop=0, optimize=True)
    print(f"{out} ({W}x{height}, {TICKS} frames, {out.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "demo.gif")
