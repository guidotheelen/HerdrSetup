"""The camp's two attention sounds, soft and wooden like a puzzle game's: herdr-app/sounds/{done,blocked}.mp3.

Every note is a pluck, a kalimba or a marimba bar: a warm sine with a quieter octave and a short
bright partial that dies first, a fast but soft attack and a long fall, then a little room echo.
Short and simple: done is two notes rising a fourth (G6, C7), blocked two wooden knocks falling
a fourth (A4, E4), each under half a second. The sounds are this setup's
own, made here; nothing is sampled.
Needs lame. python3 critters/chime.py
"""
import math, struct, subprocess, tempfile, wave
from pathlib import Path

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "herdr-app/sounds"


def pluck(freq, secs, vol=0.5, decay=6.0, bright=0.12, wood=False):
    """One plucked note. wood: a marimba-like bar (its bright partial at 4x, damped sooner)."""
    n = int(RATE * secs)
    partial = 4.0 if wood else 5.9  # a marimba bar's second mode, a kalimba tine's
    out = []
    for i in range(n):
        t = i / RATE
        v = math.sin(2 * math.pi * freq * t)
        v += 0.28 * math.sin(2 * math.pi * 2 * freq * t) * math.exp(-decay * 1.6 * t)
        v += bright * math.sin(2 * math.pi * partial * freq * t) * math.exp(-decay * 6 * t)
        v *= vol * math.exp(-decay * t)
        v *= min(1.0, i / (0.006 * RATE))  # a soft 6 ms attack: a felt tip, not a click
        v *= min(1.0, (n - i) / (0.01 * RATE))
        out.append(v)
    return out


def at(track, start, samples):
    """Lays samples into track from `start` seconds on, growing it as needed."""
    s = int(start * RATE)
    if len(track) < s + len(samples):
        track.extend([0.0] * (s + len(samples) - len(track)))
    for i, v in enumerate(samples):
        track[s + i] += v
    return track


def room(samples, delay=0.075, feedback=0.28, taps=4):
    """A small room: a few soft echoes, each quieter and a little darker."""
    d = int(delay * RATE)
    out = samples + [0.0] * d * taps
    for k in range(1, taps + 1):
        g = feedback ** k
        prev = 0.0
        for i, v in enumerate(samples):
            prev = prev * 0.5 + v * 0.5  # each echo duller than the last
            out[i + d * k] += g * prev
    return out


def write(name, samples):
    peak = max(abs(v) for v in samples) or 1
    samples = [0.7 * v / peak for v in samples]
    with tempfile.NamedTemporaryFile(suffix=".wav") as f:
        with wave.open(f.name, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
            w.writeframes(b"".join(struct.pack("<h", int(s * 32767)) for s in samples))
        subprocess.run(["lame", "--quiet", "-b", "128", f.name, str(OUT / f"{name}.mp3")], check=True)


C6, D6, E6, G6, A6, C7 = 1046.5, 1174.7, 1318.5, 1568.0, 1760.0, 2093.0
A4, E4 = 440.0, 329.6

if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    done = []
    at(done, 0.0, pluck(G6, 0.18, vol=0.45, decay=14))
    at(done, 0.07, pluck(C7, 0.35, vol=0.5, decay=11))
    write("done", room(done, delay=0.05, feedback=0.15, taps=2))

    blocked = []
    at(blocked, 0.0, pluck(A4, 0.2, vol=0.6, decay=16, bright=0.2, wood=True))
    at(blocked, 0.1, pluck(E4, 0.3, vol=0.65, decay=12, bright=0.2, wood=True))
    write("blocked", room(blocked, delay=0.05, feedback=0.15, taps=2))
    print("done.mp3 and blocked.mp3 in", OUT)
