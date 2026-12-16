"""The camp's two attention sounds, as square-wave chiptunes: herdr-app/sounds/{done,blocked}.mp3.

done: a coin (B5 then a long E6). blocked: two quick A5s dropping to E5.
Needs lame. python3 critters/chime.py
"""
import math, struct, subprocess, tempfile, wave
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "herdr-app/sounds"


def square(freq, secs, vol=0.22, decay=0.0):
    n = int(RATE * secs)
    out = []
    for i in range(n):
        t = i / RATE
        v = vol * (1 if math.sin(2 * math.pi * freq * t) >= 0 else -1)
        if decay:
            v *= math.exp(-decay * t)
        # 3 ms fades, so notes don't click
        v *= min(1, i / (0.003 * RATE), (n - i) / (0.003 * RATE))
        out.append(v)
    return out


def rest(secs):
    return [0.0] * int(RATE * secs)


def write(name, samples):
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        with wave.open(f.name, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
            w.writeframes(b"".join(struct.pack("<h", int(s * 32767)) for s in samples))
        subprocess.run(["lame", "--quiet", "-b", "96", f.name, str(OUT / f"{name}.mp3")], check=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    write("done", square(988, 0.08) + square(1319, 0.42, decay=7))
    write("blocked", square(880, 0.09) + rest(0.04) + square(880, 0.09) + rest(0.04) + square(659, 0.3, decay=5))
    print("done.mp3 and blocked.mp3 in", OUT)
